const { describe, it, before, beforeEach, after } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs/promises");
const os = require("node:os");
const path = require("node:path");
const mongoose = require("mongoose");
const jwt = require("jsonwebtoken");
const request = require("supertest");
const { MongoMemoryReplSet } = require("mongodb-memory-server");
const { seedFixture } = require("../scripts/benchmark");
const User = require("../models/User");
const Developer = require("../models/Developer");
const Zone = require("../models/Zone");
const Project = require("../models/Project");
const Unit = require("../models/Unit");
let mongo;
let app;
let uploads;
let token;
let fixture;
const get = (entity, query = {}) =>
  request(app).get(`/api/${entity}/list`).set("Authorization", `Bearer ${token}`).query(query);

describe("bounded catalog summaries and server filtering", { concurrency: false }, () => {
  before(async () => {
    process.env.NODE_ENV = "test";
    process.env.JWT_SECRET = "isolated-summary-regression-tests-only";
    uploads = await fs.mkdtemp(path.join(os.tmpdir(), "real-estate-summary-tests-"));
    process.env.UPLOAD_DIR = uploads;
    mongo = await MongoMemoryReplSet.create({ replSet: { count: 1, storageEngine: "wiredTiger" } });
    await mongoose.connect(mongo.getUri(), { dbName: "isolated_summary_tests" });
    app = require("../app");
    await Promise.all([User, Developer, Zone, Project, Unit].map((model) => model.init()));
  });
  beforeEach(async () => {
    await Promise.all([User, Developer, Zone, Project, Unit].map((model) => model.deleteMany({})));
    fixture = await seedFixture();
    token = jwt.sign({ id: fixture.user.id }, process.env.JWT_SECRET);
  });
  after(async () => {
    await mongoose.disconnect();
    if (mongo) await mongo.stop();
    if (uploads) await fs.rm(uploads, { recursive: true, force: true });
  });

  it("retains legacy list populations when summary is omitted", async () => {
    const projects = await get("project").expect(200);
    assert.equal(projects.body.length, 10);
    assert.equal(projects.body[0].units.length, 30);
    assert.equal(projects.body[0].startingPrice, 1000000);
    const developers = await get("developer").expect(200);
    assert.equal(developers.body[0].projects.length, 10);
    const units = await get("unit").expect(200);
    assert.equal(units.body.length, 100);
    assert.equal(typeof units.body[0].description, "string");
  });

  it("returns project card summaries with correct counts, price, currency and relation names", async () => {
    const response = await get("project", { summary: "1" }).expect(200);
    assert.equal(response.body.length, 10);
    for (const project of response.body) {
      assert.equal(project.units, undefined);
      assert.equal(project.unitCount, 30);
      assert.equal(project.startingPrice, 1000000);
      assert.equal(project.startingCurrency, "USD");
      assert.equal(project.developer.name, fixture.developer.name);
      assert.equal(project.zone.name, fixture.zone.name);
      assert.equal(project.developer.description, undefined);
      assert.equal(project.zone.description, undefined);
    }
    assert.ok(
      Buffer.byteLength(response.text) < 25000,
      "10 cards should not transfer 300 unit records",
    );
  });

  it("keeps project summary payload bounded when hundreds of additional child units are added", async () => {
    const before = await get("project", { summary: "1" }).expect(200);
    await Unit.insertMany(
      Array.from({ length: 500 }, (_, index) => ({
        title: `Extra unit ${index}`,
        description: "Large child description. ".repeat(100),
        project: fixture.projects[0]._id,
        developer: fixture.developer._id,
        zone: fixture.zone._id,
        price: 2000000,
        currency: "USD",
        image: "uploads/example.png",
        location: { type: "Point", coordinates: [31, 30] },
      })),
    );
    const after = await get("project", { summary: "1" }).expect(200);
    assert.ok(Buffer.byteLength(after.text) <= Buffer.byteLength(before.text) + 50);
    assert.equal(after.body.find((item) => item._id === fixture.projects[0].id).unitCount, 530);
    assert.ok(after.body.every((item) => item.units === undefined));
  });

  it("does not compare prices across currencies and handles projects without units", async () => {
    await Unit.updateOne({ project: fixture.projects[0]._id }, { currency: "EGP" });
    const empty = await Project.create({
      name: "Empty project",
      description: "No units yet",
      image: "uploads/example.png",
      developer: fixture.developer._id,
      zone: fixture.zone._id,
    });
    const response = await get("project", { summary: "1" }).expect(200);
    for (const id of [fixture.projects[0].id, empty.id]) {
      const project = response.body.find((item) => item._id === id);
      assert.equal(project.startingPrice, null);
      assert.equal(project.startingCurrency, null);
    }
  });

  it("returns developer counts without embedding all child projects", async () => {
    const before = await get("developer", { summary: "1" }).expect(200);
    assert.equal(before.body[0].projectCount, 10);
    assert.equal(before.body[0].projects, undefined);
    await Project.insertMany(
      Array.from({ length: 100 }, (_, index) => ({
        name: `Extra project ${index}`,
        description: "Large project description. ".repeat(100),
        image: "uploads/example.png",
        developer: fixture.developer._id,
        zone: fixture.zone._id,
      })),
    );
    const after = await get("developer", { summary: "1" }).expect(200);
    assert.equal(after.body[0].projectCount, 110);
    assert.equal(after.body[0].projects, undefined);
    assert.ok(Buffer.byteLength(after.text) <= Buffer.byteLength(before.text) + 50);
  });

  it("returns compact unit cards with named references and no long descriptions", async () => {
    const response = await get("unit", { summary: "1", limit: 20 }).expect(200);
    assert.equal(response.body.length, 20);
    for (const unit of response.body) {
      assert.equal(unit.description, undefined);
      assert.equal(unit.developer.name, fixture.developer.name);
      assert.equal(unit.zone.name, fixture.zone.name);
      assert.equal(typeof unit.project.name, "string");
      assert.equal(unit.project.description, undefined);
      assert.equal(unit.developer.description, undefined);
      assert.equal(unit.zone.description, undefined);
      assert.equal(unit.currency, "USD");
      assert.equal(typeof unit.price, "number");
      assert.deepEqual(unit.location.type, "Point");
      assert.equal(unit.image, "uploads/units/example.png");
    }
    assert.ok(Buffer.byteLength(response.text) < 20000);
  });

  it("uses summary page size20 and stable pages without changing the legacy default100", async () => {
    const first = await get("unit", { summary: "1" }).expect(200);
    const second = await get("unit", { summary: "1", page: 2 }).expect(200);
    assert.equal(first.body.length, 20);
    assert.equal(second.body.length, 20);
    const firstIds = new Set(first.body.map((item) => item._id));
    assert.ok(second.body.every((item) => !firstIds.has(item._id)));
    const legacy = await get("unit").expect(200);
    assert.equal(legacy.body.length, 100);
  });

  it("filters names and titles on the server using trimmed case-insensitive literal q", async () => {
    const projects = await get("project", { summary: "1", q: "  pRoJeCt 03  " }).expect(200);
    assert.deepEqual(
      projects.body.map((item) => item.name),
      ["Project 03"],
    );
    const units = await get("unit", {
      summary: "1",
      q: " unit 3- ",
      projectId: fixture.projects[2].id,
    }).expect(200);
    assert.equal(units.body.length, 20);
    assert.ok(
      units.body.every(
        (item) => item.project._id === fixture.projects[2].id && item.title.startsWith("Unit 3-"),
      ),
    );
    const developers = await get("developer", { summary: "1", q: "BENCHMARK DEVELOPER" }).expect(
      200,
    );
    assert.equal(developers.body.length, 1);
    const zones = await get("zone", { summary: "1", q: "no match" }).expect(200);
    assert.deepEqual(zones.body, []);
    for (const q of ["[", ".*", "Synthetic catalog data"]) {
      const literal = await get("project", { summary: "1", q }).expect(200);
      assert.deepEqual(literal.body, []);
    }
  });

  it("rejects invalid summary flags and malformed or excessive search queries", async () => {
    for (const summary of ["", "0", "true", "2", ["1", "1"]])
      await get("project", { summary }).expect(400);
    for (const q of ["a".repeat(101), ["Project", "Unit"], { value: "Project" }])
      await get("project", { summary: "1", q }).expect(400);
  });

  it("preserves reference filters and pagination after applying q", async () => {
    const outside = await get("unit", {
      summary: "1",
      q: "Unit 1-",
      projectId: fixture.projects[1].id,
    }).expect(200);
    assert.deepEqual(outside.body, []);
    const page = await get("unit", {
      summary: "1",
      q: "Unit 1-",
      developerId: fixture.developer.id,
      zoneId: fixture.zone.id,
      page: 2,
      limit: 20,
    }).expect(200);
    assert.equal(page.body.length, 10);
    assert.ok(page.body.every((item) => item.title.startsWith("Unit 1-")));
  });

  it("returns compact project details without child units while preserving descriptions, counts and prices", async () => {
    const response = await request(app)
      .get(`/api/project/list/${fixture.projects[0].id}`)
      .set("Authorization", `Bearer ${token}`)
      .query({ compact: "1" })
      .expect(200);
    assert.equal(response.body.description, fixture.projects[0].description);
    assert.equal(response.body.units, undefined);
    assert.equal(response.body.unitCount, 30);
    assert.equal(response.body.startingPrice, 1000000);
    assert.equal(response.body.startingCurrency, "USD");
    assert.equal(response.body.developer.name, fixture.developer.name);
    assert.equal(response.body.zone.name, fixture.zone.name);
    assert.ok(Buffer.byteLength(response.text) < 5000);
    const legacy = await request(app)
      .get(`/api/project/list/${fixture.projects[0].id}`)
      .set("Authorization", `Bearer ${token}`)
      .expect(200);
    assert.equal(legacy.body.units.length, 30);
    assert.equal(legacy.body.description, response.body.description);
  });

  it("returns compact developer details without child projects and preserves legacy detail expansion", async () => {
    const response = await request(app)
      .get(`/api/developer/list/${fixture.developer.id}`)
      .set("Authorization", `Bearer ${token}`)
      .query({ compact: "1" })
      .expect(200);
    assert.equal(response.body.description, fixture.developer.description);
    assert.equal(response.body.projects, undefined);
    assert.equal(response.body.projectCount, 10);
    const legacy = await request(app)
      .get(`/api/developer/list/${fixture.developer.id}`)
      .set("Authorization", `Bearer ${token}`)
      .expect(200);
    assert.equal(legacy.body.projects.length, 10);
    assert.equal(legacy.body.description, response.body.description);
  });

  it("filters project summaries by developer and zone for paginated related-project lists", async () => {
    const otherDeveloper = await Developer.create({
      name: "Other developer",
      description: "Second developer",
      logo: "uploads/example.png",
    });
    const otherZone = await Zone.create({
      name: "Other zone",
      description: "Second zone",
      image: "uploads/example.png",
    });
    const otherProject = await Project.create({
      name: "Other project",
      description: "Second project",
      image: "uploads/example.png",
      developer: otherDeveloper._id,
      zone: otherZone._id,
    });
    const byDeveloper = await get("project", {
      summary: "1",
      developerId: fixture.developer.id,
    }).expect(200);
    assert.equal(byDeveloper.body.length, 10);
    assert.ok(byDeveloper.body.every((item) => item.developer._id === fixture.developer.id));
    const byZone = await get("project", { summary: "1", zoneId: otherZone.id }).expect(200);
    assert.deepEqual(
      byZone.body.map((item) => item._id),
      [otherProject.id],
    );
    const mismatch = await get("project", {
      summary: "1",
      developerId: fixture.developer.id,
      zoneId: otherZone.id,
    }).expect(200);
    assert.deepEqual(mismatch.body, []);
    const page = await get("project", {
      summary: "1",
      developerId: fixture.developer.id,
      zoneId: fixture.zone.id,
      limit: 6,
      page: 2,
    }).expect(200);
    assert.equal(page.body.length, 4);
    await get("project", { summary: "1", developerId: "invalid" }).expect(400);
  });
});
