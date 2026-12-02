const { describe, it, before, beforeEach, after } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs/promises");
const os = require("node:os");
const path = require("node:path");
const mongoose = require("mongoose");
const jwt = require("jsonwebtoken");
const bcrypt = require("bcrypt");
const request = require("supertest");
const { MongoMemoryReplSet } = require("mongodb-memory-server");

// A real 1x1 PNG. All database state and uploaded files belong to this test run.
const png = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jN1sAAAAASUVORK5CYII=",
  "base64",
);
let mongo;
let app;
let uploads;
let passwordHash;
let adminToken;
let userToken;
let fixture;
const User = require("../models/User");
const Developer = require("../models/Developer");
const Zone = require("../models/Zone");
const Project = require("../models/Project");
const Unit = require("../models/Unit");
const freshId = () => new mongoose.Types.ObjectId().toString();
const auth = (req, token = adminToken) => req.set("Authorization", `Bearer ${token}`);
const post = (entity, fields, fileField = "image", token = adminToken) => {
  let req = auth(request(app).post(`/api/${entity}/create`), token);
  for (const [key, value] of Object.entries(fields)) req = req.field(key, String(value));
  return req.attach(fileField, png, { filename: "property.png", contentType: "image/png" });
};
const unitFields = (overrides = {}) => ({
  title: "Garden apartment",
  description: "A unit in the selected project",
  project: fixture.project.id,
  price: "1250000",
  latitude: "30",
  longitude: "31",
  ...overrides,
});
const seedUnit = (overrides = {}) =>
  Unit.create({
    title: "Existing apartment",
    description: "A catalog listing",
    project: fixture.project._id,
    developer: fixture.developer._id,
    zone: fixture.zone._id,
    price: 1250000,
    currency: "USD",
    image: "uploads/units/fixture.png",
    location: { type: "Point", coordinates: [31, 30] },
    ...overrides,
  });

describe("real estate catalog HTTP and database invariants", { concurrency: false }, () => {
  before(async () => {
    process.env.NODE_ENV = "test";
    process.env.JWT_SECRET = "catalog-tests-only-do-not-use-in-production";
    uploads = await fs.mkdtemp(path.join(os.tmpdir(), "real-estate-tests-"));
    process.env.UPLOAD_DIR = uploads;
    mongo = await MongoMemoryReplSet.create({ replSet: { count: 1, storageEngine: "wiredTiger" } });
    await mongoose.connect(mongo.getUri());
    app = require("../app");
    await Promise.all([User.init(), Developer.init(), Zone.init(), Project.init(), Unit.init()]);
    passwordHash = await bcrypt.hash("correct-horse-battery", 10);
  });

  beforeEach(async () => {
    await Promise.all([User, Unit, Project, Developer, Zone].map((model) => model.deleteMany({})));
    const [admin, user, developer, otherDeveloper, zone, otherZone] = await Promise.all([
      User.create({
        name: "Catalog admin",
        email: "admin@example.com",
        password: passwordHash,
        role: "admin",
      }),
      User.create({
        name: "Catalog reader",
        email: "reader@example.com",
        password: passwordHash,
        role: "user",
      }),
      Developer.create({
        name: "Developer A",
        description: "First developer",
        logo: "uploads/a.png",
      }),
      Developer.create({
        name: "Developer B",
        description: "Second developer",
        logo: "uploads/b.png",
      }),
      Zone.create({ name: "Zone A", description: "First zone", image: "uploads/a.png" }),
      Zone.create({ name: "Zone B", description: "Second zone", image: "uploads/b.png" }),
    ]);
    const project = await Project.create({
      name: "Project A",
      description: "First project",
      image: "uploads/a.png",
      developer: developer._id,
      zone: zone._id,
    });
    const otherProject = await Project.create({
      name: "Project B",
      description: "Second project",
      image: "uploads/b.png",
      developer: otherDeveloper._id,
      zone: otherZone._id,
    });
    fixture = { admin, user, developer, otherDeveloper, zone, otherZone, project, otherProject };
    adminToken = jwt.sign({ id: admin.id, role: "admin" }, process.env.JWT_SECRET);
    userToken = jwt.sign({ id: user.id, role: "user" }, process.env.JWT_SECRET);
  });

  after(async () => {
    await mongoose.disconnect();
    if (mongo) await mongo.stop();
    if (uploads) await fs.rm(uploads, { recursive: true, force: true });
  });

  it("requires authentication for reading catalog data", async () => {
    await request(app).get("/api/unit/list").expect(401);
    await auth(request(app).get("/api/unit/list"), userToken).expect(200);
  });

  it("rejects writes by readers even if their signed token claims admin", async () => {
    const forgedRole = jwt.sign({ id: fixture.user.id, role: "admin" }, process.env.JWT_SECRET);
    await post(
      "zone",
      { name: "Forbidden", description: "Reader write" },
      "image",
      forgedRole,
    ).expect(403);
    assert.equal(await Zone.countDocuments({ name: "Forbidden" }), 0);
  });

  it("rejects malformed bearer authorization", async () => {
    await request(app)
      .get("/api/unit/list")
      .set("Authorization", `NotBearer ${adminToken}`)
      .expect(401);
  });

  it("normalizes registration email and never accepts an administrator role from registration", async () => {
    await request(app)
      .post("/api/users/register")
      .send({
        name: " New User ",
        email: " NEW@Example.COM ",
        password: "new-user-password",
        role: "admin",
      })
      .expect(400);
    assert.equal(await User.countDocuments({ role: "admin" }), 1);
    await request(app)
      .post("/api/users/register")
      .send({
        name: " New User ",
        email: " NEW@Example.COM ",
        password: "new-user-password",
      })
      .expect(201);
    const saved = await User.findOne({ email: "new@example.com" });
    assert.ok(saved, "normalized email must be persisted");
    assert.equal(saved.role, "user");
    assert.ok(await bcrypt.compare("new-user-password", saved.password));
    assert.notEqual(saved.password, "new-user-password");
    await request(app)
      .post("/api/users/login")
      .send({ email: " NEW@example.com ", password: "new-user-password" })
      .expect(200);
    await request(app)
      .post("/api/users/register")
      .send({ name: "Duplicate", email: "NEW@EXAMPLE.COM", password: "another-password" })
      .expect(400);
  });

  it("returns invalid credentials rather than server errors for malformed login values", async () => {
    for (const payload of [
      {},
      { email: { $ne: null }, password: "password" },
      { email: "reader@example.com", password: {} },
    ]) {
      const res = await request(app).post("/api/users/login").send(payload);
      assert.ok([400, 401].includes(res.status), `unexpected status ${res.status}`);
      assert.equal(res.body.token, undefined);
    }
    await request(app)
      .post("/api/users/login")
      .send({ email: "reader@example.com", password: "wrong-password" })
      .expect(401);
  });

  it("requires a nonblank registration name, valid email and bounded password", async () => {
    for (const payload of [
      { name: " ", email: "valid@example.com", password: "valid-password" },
      { name: "Valid", email: "not-an-email", password: "valid-password" },
      { name: "Valid", email: "valid@example.com", password: "1" },
      { name: "Valid", email: { $ne: null }, password: "valid-password" },
    ])
      await request(app).post("/api/users/register").send(payload).expect(400);
    assert.equal(await User.countDocuments(), 2);
  });

  it("creates units using the selected project's developer and zone", async () => {
    const res = await post("unit", unitFields()).expect(201);
    const saved = await Unit.findById(res.body._id);
    assert.equal(String(saved.project), fixture.project.id);
    assert.equal(String(saved.developer), fixture.developer.id);
    assert.equal(String(saved.zone), fixture.zone.id);
    assert.equal(saved.price, 1250000);
    assert.equal(saved.currency, "USD");
    assert.deepEqual(saved.location.coordinates, [31, 30]);
    assert.ok(saved.image.includes("uploads/units/"));
  });

  it("accepts zero and negative coordinates without hiding valid units", async () => {
    const res = await post("unit", unitFields({ latitude: "0", longitude: "-73.5" })).expect(201);
    assert.deepEqual(res.body.location.coordinates, [-73.5, 0]);
    const found = await auth(request(app).get(`/api/unit/list/${res.body._id}`)).expect(200);
    assert.deepEqual(found.body.location.coordinates, [-73.5, 0]);
  });

  it("rejects units whose supplied developer or zone contradicts their project", async () => {
    await post("unit", unitFields({ developer: fixture.otherDeveloper.id })).expect(400);
    await post("unit", unitFields({ zone: fixture.otherZone.id })).expect(400);
    assert.equal(await Unit.countDocuments(), 0);
  });

  it("rejects nonexistent or malformed unit projects", async () => {
    for (const project of [freshId(), "bad-id", ""])
      await post("unit", unitFields({ project })).expect(400);
    assert.equal(await Unit.countDocuments(), 0);
  });

  it("rejects missing, zero, negative and nonfinite asking prices", async () => {
    for (const price of ["", "0", "-1", "NaN", "Infinity", "123abc"]) {
      await post("unit", unitFields({ price })).expect(400);
    }
    const fields = unitFields();
    delete fields.price;
    await post("unit", fields).expect(400);
    assert.equal(await Unit.countDocuments(), 0);
  });

  it("stores an explicitly selected currency and rejects unsupported currency codes", async () => {
    const res = await post("unit", unitFields({ currency: "EGP" })).expect(201);
    assert.equal(res.body.currency, "EGP");
    await post("unit", unitFields({ currency: "ZZZ" })).expect(400);
  });

  it("rejects invalid geographic coordinates before writing to MongoDB", async () => {
    for (const overrides of [
      { latitude: "91" },
      { latitude: "-91" },
      { longitude: "181" },
      { longitude: "-181" },
      { latitude: "30abc" },
      { longitude: "Infinity" },
      { latitude: "" },
    ])
      await post("unit", unitFields(overrides)).expect(400);
    assert.equal(await Unit.countDocuments(), 0);
  });

  it("requires image uploads and rejects non-image uploads", async () => {
    await auth(request(app).post("/api/unit/create")).send(unitFields()).expect(400);
    let req = auth(request(app).post("/api/unit/create"));
    for (const [key, value] of Object.entries(unitFields())) req = req.field(key, value);
    await req
      .attach("image", Buffer.from("<script>alert(1)</script>"), {
        filename: "payload.html",
        contentType: "text/html",
      })
      .expect(400);
    assert.equal(await Unit.countDocuments(), 0);
  });

  it("creates projects only with existing developer and zone references", async () => {
    const fields = {
      name: "New project",
      description: "Description",
      developer: fixture.developer.id,
      zone: fixture.zone.id,
    };
    await post("project", { ...fields, developer: freshId() }).expect(400);
    await post("project", { ...fields, zone: freshId() }).expect(400);
    const res = await post("project", fields).expect(201);
    assert.equal(res.body.developer, fixture.developer.id);
    assert.equal(res.body.zone, fixture.zone.id);
    assert.equal(await Project.countDocuments(), 3);
  });

  it("filters units by actual developer, zone and project references", async () => {
    const first = await seedUnit();
    await seedUnit({
      project: fixture.otherProject._id,
      developer: fixture.otherDeveloper._id,
      zone: fixture.otherZone._id,
    });
    for (const query of [
      { developerId: fixture.developer.id },
      { zoneId: fixture.zone.id },
      { projectId: fixture.project.id },
      { developerId: fixture.developer.id, zoneId: fixture.zone.id, projectId: fixture.project.id },
    ]) {
      const res = await auth(request(app).get("/api/unit/list")).query(query).expect(200);
      assert.deepEqual(
        res.body.map((item) => item._id),
        [first.id],
      );
    }
    const empty = await auth(request(app).get("/api/unit/list"))
      .query({ developerId: fixture.developer.id, zoneId: fixture.otherZone.id })
      .expect(200);
    assert.deepEqual(empty.body, []);
    await auth(request(app).get("/api/unit/list")).query({ developerId: "bad-id" }).expect(400);
  });

  it("rejects invalid IDs and returns 404 for missing records on every operation", async () => {
    for (const entity of ["developer", "zone", "project", "unit"]) {
      await auth(request(app).get(`/api/${entity}/list/bad-id`)).expect(400);
      await auth(request(app).post(`/api/${entity}/update/bad-id`))
        .send({ description: "Changed" })
        .expect(400);
      await auth(request(app).delete(`/api/${entity}/delete/bad-id`)).expect(400);
      const id = freshId();
      await auth(request(app).get(`/api/${entity}/list/${id}`)).expect(404);
      await auth(request(app).post(`/api/${entity}/update/${id}`))
        .send({ description: "Changed" })
        .expect(404);
      await auth(request(app).delete(`/api/${entity}/delete/${id}`)).expect(404);
    }
  });

  it("runs validation on updates and rejects unknown fields and update operators", async () => {
    const unit = await seedUnit();
    for (const change of [
      { price: -5 },
      { price: null },
      { title: " " },
      { $set: { price: -1 } },
      { location: { type: "Point", coordinates: [0, 0] } },
      { createdAt: "2000-01-01" },
    ]) {
      await auth(request(app).post(`/api/unit/update/${unit.id}`))
        .send(change)
        .expect(400);
    }
    for (const [entity, record] of [
      ["developer", fixture.developer],
      ["zone", fixture.zone],
      ["project", fixture.project],
    ]) {
      await auth(request(app).post(`/api/${entity}/update/${record.id}`))
        .send({ name: " " })
        .expect(400);
      await auth(request(app).post(`/api/${entity}/update/${record.id}`))
        .send({ $set: { name: "Injected" } })
        .expect(400);
    }
    const saved = await Unit.findById(unit.id);
    assert.equal(saved.price, 1250000);
    assert.deepEqual(saved.location.coordinates, [31, 30]);
    assert.equal((await Developer.findById(fixture.developer.id)).name, "Developer A");
  });

  it("updates both coordinates together and refuses one-coordinate changes", async () => {
    const unit = await seedUnit();
    await auth(request(app).post(`/api/unit/update/${unit.id}`))
      .send({ latitude: 0 })
      .expect(400);
    await auth(request(app).post(`/api/unit/update/${unit.id}`))
      .send({ longitude: 0 })
      .expect(400);
    const changed = await auth(request(app).post(`/api/unit/update/${unit.id}`))
      .send({ latitude: -20, longitude: 0 })
      .expect(200);
    assert.deepEqual(changed.body.location.coordinates, [0, -20]);
  });

  it("moves a unit to another project and updates inherited references consistently", async () => {
    const unit = await seedUnit();
    const changed = await auth(request(app).post(`/api/unit/update/${unit.id}`))
      .send({ project: fixture.otherProject.id })
      .expect(200);
    assert.equal(changed.body.project, fixture.otherProject.id);
    assert.equal(changed.body.developer, fixture.otherDeveloper.id);
    assert.equal(changed.body.zone, fixture.otherZone.id);
    await auth(request(app).post(`/api/unit/update/${unit.id}`))
      .send({ developer: fixture.developer.id })
      .expect(400);
    assert.equal(String((await Unit.findById(unit.id)).developer), fixture.otherDeveloper.id);
  });

  it("blocks project parent changes while child units exist", async () => {
    await seedUnit();
    await auth(request(app).post(`/api/project/update/${fixture.project.id}`))
      .send({ developer: fixture.otherDeveloper.id })
      .expect(409);
    await auth(request(app).post(`/api/project/update/${fixture.project.id}`))
      .send({ zone: fixture.otherZone.id })
      .expect(409);
    await auth(request(app).post(`/api/project/update/${fixture.project.id}`))
      .send({ description: "A corrected description" })
      .expect(200);
    assert.equal(
      String((await Project.findById(fixture.project.id)).developer),
      fixture.developer.id,
    );
  });

  it("allows parent corrections on projects with no units after checking references", async () => {
    const changed = await auth(request(app).post(`/api/project/update/${fixture.project.id}`))
      .send({ developer: fixture.otherDeveloper.id, zone: fixture.otherZone.id })
      .expect(200);
    assert.equal(changed.body.developer, fixture.otherDeveloper.id);
    assert.equal(changed.body.zone, fixture.otherZone.id);
    await auth(request(app).post(`/api/project/update/${fixture.project.id}`))
      .send({ developer: freshId() })
      .expect(400);
  });

  it("prevents parent deletion until all dependent records are removed", async () => {
    const unit = await seedUnit();
    await auth(request(app).delete(`/api/project/delete/${fixture.project.id}`)).expect(409);
    await auth(request(app).delete(`/api/developer/delete/${fixture.developer.id}`)).expect(409);
    await auth(request(app).delete(`/api/zone/delete/${fixture.zone.id}`)).expect(409);
    assert.ok(await Unit.findById(unit.id));
    await auth(request(app).delete(`/api/unit/delete/${unit.id}`)).expect(204);
    await auth(request(app).delete(`/api/project/delete/${fixture.project.id}`)).expect(204);
    await auth(request(app).delete(`/api/developer/delete/${fixture.developer.id}`)).expect(204);
    await auth(request(app).delete(`/api/zone/delete/${fixture.zone.id}`)).expect(204);
  });

  it("also protects developer and zone references held by legacy standalone units", async () => {
    await Project.deleteOne({ _id: fixture.project._id });
    await Unit.collection.insertOne({
      title: "Legacy standalone",
      description: "Imported data",
      developer: fixture.developer._id,
      zone: fixture.zone._id,
      price: 1,
      image: "uploads/legacy.png",
      location: { type: "Point", coordinates: [31, 30] },
    });
    await auth(request(app).delete(`/api/developer/delete/${fixture.developer.id}`)).expect(409);
    await auth(request(app).delete(`/api/zone/delete/${fixture.zone.id}`)).expect(409);
  });

  it("returns nearby data with images, populated references and kilometers", async () => {
    const unit = await seedUnit();
    await seedUnit({ location: { type: "Point", coordinates: [50, 50] } });
    const res = await auth(request(app).get("/api/unit/search"))
      .query({ userLat: 30, userLng: 31, radius: 10, page: 1, limit: 20 })
      .expect(200);
    assert.deepEqual(res.body.meta, { page: 1, limit: 20, total: 1 });
    assert.equal(res.body.data.length, 1);
    const found = res.body.data[0];
    assert.equal(found._id, unit.id);
    assert.equal(found.image, unit.image);
    assert.equal(found.developer.name, fixture.developer.name);
    assert.equal(found.zone.name, fixture.zone.name);
    assert.ok(found.distanceKm >= 0 && found.distanceKm < 0.001);
  });

  it("rejects malformed coordinates, radius and pagination on nearby searches", async () => {
    for (const overrides of [
      { userLat: "91" },
      { userLng: "181" },
      { userLat: "30abc" },
      { userLng: "Infinity" },
      { radius: "0" },
      { radius: "-1" },
      { radius: "201" },
      { radius: "NaN" },
      { page: "0" },
      { page: "-1" },
      { page: "1.5" },
      { page: "1abc" },
      { limit: "0" },
      { limit: "-1" },
      { limit: "101" },
      { limit: "1.5" },
      { limit: "abc" },
    ])
      await auth(request(app).get("/api/unit/search"))
        .query({ userLat: 30, userLng: 31, ...overrides })
        .expect(400);
  });

  it("paginates nearby results while retaining the full match count", async () => {
    await seedUnit();
    await seedUnit({
      title: "Second nearby unit",
      location: { type: "Point", coordinates: [31.001, 30] },
    });
    const first = await auth(request(app).get("/api/unit/search"))
      .query({ userLat: 30, userLng: 31, limit: 1 })
      .expect(200);
    const second = await auth(request(app).get("/api/unit/search"))
      .query({ userLat: 30, userLng: 31, limit: 1, page: 2 })
      .expect(200);
    assert.equal(first.body.meta.total, 2);
    assert.equal(second.body.meta.total, 2);
    assert.equal(first.body.data.length, 1);
    assert.equal(second.body.data.length, 1);
    assert.notEqual(first.body.data[0]._id, second.body.data[0]._id);
  });

  it("never leaves a unit pointing to a deleted project during simultaneous create and delete", async () => {
    const [created, deleted] = await Promise.all([
      post("unit", unitFields()),
      auth(request(app).delete(`/api/project/delete/${fixture.project.id}`)),
    ]);
    assert.ok([201, 400, 404, 409].includes(created.status), `create status ${created.status}`);
    assert.ok([204, 409].includes(deleted.status), `delete status ${deleted.status}`);
    const units = await Unit.find({ project: fixture.project._id });
    const project = await Project.findById(fixture.project.id);
    assert.ok(
      project || units.length === 0,
      "unit must never outlive a concurrently deleted project",
    );
    assert.ok(
      !(created.status === 201 && deleted.status === 204),
      "both conflicting mutations must not succeed",
    );
  });

  it("removes newly uploaded files when create or update validation fails", async () => {
    const unit = await seedUnit();
    const names = async () => {
      try {
        return (await fs.readdir(path.join(uploads, "units"))).sort();
      } catch (error) {
        if (error.code === "ENOENT") return [];
        throw error;
      }
    };
    const before = await names();
    await post("unit", unitFields({ project: freshId() })).expect(400);
    assert.deepEqual(await names(), before);
    await auth(request(app).post(`/api/unit/update/${unit.id}`))
      .field("price", "-1")
      .attach("image", png, { filename: "invalid-update.png", contentType: "image/png" })
      .expect(400);
    assert.deepEqual(await names(), before);
    assert.equal((await Unit.findById(unit.id)).image, unit.image);
  });

  it("supports multipart replacement images and serves the resulting public upload path", async () => {
    const unit = await seedUnit();
    const updated = await auth(request(app).post(`/api/unit/update/${unit.id}`))
      .field("title", "Updated photograph")
      .attach("image", png, { filename: "replacement.png", contentType: "image/png" })
      .expect(200);
    assert.notEqual(updated.body.image, unit.image);
    assert.equal(updated.body.title, "Updated photograph");
    assert.equal((await Unit.findById(unit.id)).image, updated.body.image);
    const asset = await request(app).get(`/${updated.body.image}`).expect(200);
    assert.equal(asset.headers["content-type"], "image/png");
    assert.deepEqual(asset.body, png);
  });

  it("checks image signatures and file size rather than trusting the client MIME type", async () => {
    let fake = auth(request(app).post("/api/unit/create"));
    for (const [key, value] of Object.entries(unitFields())) fake = fake.field(key, value);
    await fake
      .attach("image", Buffer.from("<script>not a PNG</script>"), {
        filename: "fake.png",
        contentType: "image/png",
      })
      .expect(400);
    let oversized = auth(request(app).post("/api/unit/create"));
    for (const [key, value] of Object.entries(unitFields()))
      oversized = oversized.field(key, value);
    await oversized
      .attach("image", Buffer.alloc(5 * 1024 * 1024 + 1), {
        filename: "oversized.png",
        contentType: "image/png",
      })
      .expect(413);
    assert.equal(await Unit.countDocuments(), 0);
  });

  it("never computes a single starting price across different currencies", async () => {
    await seedUnit({ price: 200, currency: "USD" });
    await seedUnit({ price: 100, currency: "USD" });
    const same = await auth(request(app).get(`/api/project/list/${fixture.project.id}`)).expect(
      200,
    );
    assert.equal(same.body.startingPrice, 100);
    assert.equal(same.body.unitCount, 2);
    await seedUnit({ price: 50, currency: "EGP" });
    const mixed = await auth(request(app).get(`/api/project/list/${fixture.project.id}`)).expect(
      200,
    );
    assert.equal(mixed.body.startingPrice, null);
    assert.equal(mixed.body.unitCount, 3);
    const empty = await auth(
      request(app).get(`/api/project/list/${fixture.otherProject.id}`),
    ).expect(200);
    assert.equal(empty.body.startingPrice, null);
  });

  it("rejects unknown create fields so callers cannot inject stored paths or database operators", async () => {
    await post("unit", unitFields({ image: "uploads/arbitrary.png" })).expect(400);
    await post("project", {
      name: "Injected",
      description: "Bad field",
      developer: fixture.developer.id,
      zone: fixture.zone.id,
      unknown: "value",
    }).expect(400);
    await post("zone", { name: "Injected", description: "Bad field", role: "admin" }).expect(400);
    await post(
      "developer",
      { name: "Injected", description: "Bad field", logo: "uploads/arbitrary.png" },
      "logo",
    ).expect(400);
    assert.equal(await Unit.countDocuments(), 0);
    assert.equal(await Project.countDocuments(), 2);
    assert.equal(await Zone.countDocuments(), 2);
    assert.equal(await Developer.countDocuments(), 2);
  });

  it("lets administrators remove legacy units whose old project, developer and zone were deleted", async () => {
    const orphan = await seedUnit({ project: freshId(), developer: freshId(), zone: freshId() });
    await auth(request(app).delete(`/api/unit/delete/${orphan.id}`)).expect(204);
    assert.equal(await Unit.findById(orphan.id), null);
  });

  it("lets administrators reassign an orphan unit to an existing project", async () => {
    const orphan = await seedUnit({ project: freshId(), developer: freshId(), zone: freshId() });
    const changed = await auth(request(app).post(`/api/unit/update/${orphan.id}`))
      .send({ project: fixture.otherProject.id })
      .expect(200);
    assert.equal(changed.body.project, fixture.otherProject.id);
    assert.equal(changed.body.developer, fixture.otherDeveloper.id);
    assert.equal(changed.body.zone, fixture.otherZone.id);
  });

  it("lets administrators delete legacy projects with missing parents when no units remain", async () => {
    const orphan = await Project.create({
      name: "Legacy orphan project",
      description: "Parents deleted by old API",
      image: "uploads/legacy.png",
      developer: freshId(),
      zone: freshId(),
    });
    await auth(request(app).delete(`/api/project/delete/${orphan.id}`)).expect(204);
    assert.equal(await Project.findById(orphan.id), null);
  });

  it("preserves inherited unit references during simultaneous project reassignment and unit creation", async () => {
    const [created, reassigned] = await Promise.all([
      post("unit", unitFields()),
      auth(request(app).post(`/api/project/update/${fixture.project.id}`)).send({
        developer: fixture.otherDeveloper.id,
        zone: fixture.otherZone.id,
      }),
    ]);
    assert.equal(created.status, 201);
    assert.ok([200, 409].includes(reassigned.status), `reassign status ${reassigned.status}`);
    const unit = await Unit.findById(created.body._id);
    const project = await Project.findById(fixture.project.id);
    assert.equal(String(unit.developer), String(project.developer));
    assert.equal(String(unit.zone), String(project.zone));
  });

  it("never leaves a project referencing a concurrently deleted developer", async () => {
    const developer = await Developer.create({
      name: "Unused developer",
      description: "Ready for a first project",
      logo: "uploads/legacy.png",
    });
    const [created, deleted] = await Promise.all([
      post("project", {
        name: "Concurrent project",
        description: "New project",
        developer: developer.id,
        zone: fixture.zone.id,
      }),
      auth(request(app).delete(`/api/developer/delete/${developer.id}`)),
    ]);
    assert.ok([201, 400, 404, 409].includes(created.status), `create status ${created.status}`);
    assert.ok([204, 409].includes(deleted.status), `delete status ${deleted.status}`);
    const projects = await Project.find({ developer: developer._id });
    const remainingDeveloper = await Developer.findById(developer.id);
    assert.ok(remainingDeveloper || projects.length === 0);
    assert.ok(!(created.status === 201 && deleted.status === 204));
  });

  it("accepts image-only multipart updates without requiring unrelated text changes", async () => {
    const unit = await seedUnit();
    for (const [entity, record, imageField] of [
      ["unit", unit, "image"],
      ["project", fixture.project, "image"],
      ["developer", fixture.developer, "logo"],
      ["zone", fixture.zone, "image"],
    ]) {
      const changed = await auth(request(app).post(`/api/${entity}/update/${record.id}`))
        .attach(imageField, png, { filename: "image-only.png", contentType: "image/png" })
        .expect(200);
      assert.notEqual(changed.body[imageField], record[imageField]);
      assert.equal(changed.body.description, record.description);
    }
  });

  it("treats uppercase ObjectId references as the same existing project and parents", async () => {
    const created = await post(
      "unit",
      unitFields({
        project: fixture.project.id.toUpperCase(),
        developer: fixture.developer.id.toUpperCase(),
        zone: fixture.zone.id.toUpperCase(),
      }),
    ).expect(201);
    assert.equal(created.body.project, fixture.project.id);
    assert.equal(created.body.developer, fixture.developer.id);
    assert.equal(created.body.zone, fixture.zone.id);
    // Units exist now; resubmitting unchanged uppercase parents is not a reassignment.
    await auth(request(app).post(`/api/project/update/${fixture.project.id.toUpperCase()}`))
      .send({ developer: fixture.developer.id.toUpperCase(), zone: fixture.zone.id.toUpperCase() })
      .expect(200);
    const moved = await auth(request(app).post(`/api/unit/update/${created.body._id}`))
      .send({
        project: fixture.otherProject.id.toUpperCase(),
        developer: fixture.otherDeveloper.id.toUpperCase(),
        zone: fixture.otherZone.id.toUpperCase(),
      })
      .expect(200);
    assert.equal(moved.body.project, fixture.otherProject.id);
    assert.equal(moved.body.developer, fixture.otherDeveloper.id);
    assert.equal(moved.body.zone, fixture.otherZone.id);
  });
});
