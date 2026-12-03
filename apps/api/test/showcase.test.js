const { describe, it, before, beforeEach, after } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs/promises");
const os = require("node:os");
const path = require("node:path");
const mongoose = require("mongoose");
const jwt = require("jsonwebtoken");
const request = require("supertest");
const { MongoMemoryReplSet } = require("mongodb-memory-server");
const User = require("../models/User");
const Agency = require("../models/marketplace/Agency");
const Listing = require("../models/marketplace/Listing");
const png = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAAC0lEQVR4nGP4DwQACfsD/fteaysAAAAASUVORK5CYII=",
  "base64",
);
let app, mongo, uploads;
const auth = (method, route, token) =>
  request(app)[method](route).set("Authorization", `Bearer ${token}`);
const marketplace = (method, route, token) => auth(method, `/api/marketplace${route}`, token);
const findRole = (session, kind) => {
  const role = session.roles.find(({ label }) =>
    kind === "buyer"
      ? /Buyer/i.test(label)
      : kind === "agent"
        ? /Agent/i.test(label)
        : kind === "reviewer"
          ? /Reviewer/i.test(label)
          : kind === "egypt"
            ? /Egypt/i.test(label) && !/Agent/i.test(label)
            : /Germany/i.test(label),
  );
  assert.ok(role, `missing ${kind} showcase role`);
  return role;
};
async function start() {
  const response = await request(app).post("/api/showcase/sessions").expect(201);
  assert.equal(typeof response.body.token, "string");
  return response.body;
}
async function switchRole(session, kind) {
  const selected = findRole(session, kind);
  const response = await auth("post", "/api/showcase/role", session.token)
    .send({ userId: selected.id })
    .expect(200);
  assert.equal(typeof response.body.token, "string");
  return { ...session, ...response.body, token: response.body.token };
}
async function ownAgency(token) {
  const response = await marketplace("get", "/agencies", token).expect(200);
  assert.equal(response.body.data.length, 1);
  return response.body.data[0].agency;
}
function validListing(country = "EG", reference = "SHOWCASE-NEW-1") {
  return {
    reference,
    title: "Fictional portfolio apartment",
    description: "Synthetic property for an isolated recruiter walkthrough.",
    country,
    city: country === "EG" ? "Cairo" : "Berlin",
    address: "10 Fictional Street",
    propertyType: "apartment",
    offerType: "sale",
    price: 10000000,
    currency: country === "EG" ? "EGP" : "EUR",
    area: 120,
    areaUnit: "sqm",
    bedrooms: 2,
    bathrooms: 1,
  };
}
async function newListing(token, agency, reference = "SHOWCASE-NEW-1") {
  const response = await marketplace("post", `/agencies/${agency._id}/listings`, token)
    .send(validListing(agency.country, reference))
    .expect(201);
  return response.body;
}
function upload(token, agency, listing, buffer = png) {
  return marketplace("post", `/agencies/${agency._id}/listings/${listing._id}/images`, token)
    .field("version", String(listing.version))
    .attach("image", buffer, { filename: "fictional.png", contentType: "image/png" });
}

describe("isolated guest workspaces", { concurrency: false }, () => {
  before(async () => {
    process.env.NODE_ENV = "test";
    process.env.JWT_SECRET = "isolated-showcase-regression-secret-only";
    process.env.SHOWCASE_ENABLED = "true";
    process.env.SHOWCASE_ONLY = "false";
    process.env.MARKETPLACE_COUNTRIES = "EG,DE";
    uploads = await fs.mkdtemp(path.join(os.tmpdir(), "real-estate-showcase-tests-"));
    process.env.UPLOAD_DIR = uploads;
    mongo = await MongoMemoryReplSet.create({ replSet: { count: 1, storageEngine: "wiredTiger" } });
    await mongoose.connect(mongo.getUri(), { dbName: "isolated_showcase_tests" });
    app = require("../app");
    await Promise.all(Object.values(mongoose.models).map((model) => model.init()));
  });
  beforeEach(async () => {
    process.env.NODE_ENV = "test";
    process.env.SHOWCASE_ENABLED = "true";
    process.env.SHOWCASE_ONLY = "false";
    await Promise.all(
      Object.values(mongoose.connection.collections).map((collection) => collection.deleteMany({})),
    );
  });
  after(async () => {
    await mongoose.disconnect();
    if (mongo) await mongo.stop();
    if (uploads) await fs.rm(uploads, { recursive: true, force: true });
  });

  it("starts a temporary public session with five verified fictional users and no administrator credentials", async () => {
    const before = Date.now();
    const session = await start();
    assert.equal(session.roles.length, 5);
    for (const kind of ["buyer", "egypt", "germany", "agent", "reviewer"]) findRole(session, kind);
    assert.equal(new Set(session.roles.map((role) => role.id)).size, 5);
    const expiry = Date.parse(session.expiresAt);
    assert.ok(expiry >= before + 119 * 60000 && expiry <= Date.now() + 121 * 60000);
    const identities = await User.find({ _id: { $in: session.roles.map((role) => role.id) } });
    assert.equal(identities.length, 5);
    assert.ok(
      identities.every(
        (user) => user.role === "user" && user.emailVerifiedAt && user.showcaseSession,
      ),
    );
    assert.equal(new Set(identities.map((user) => String(user.showcaseSession))).size, 1);
    assert.ok(identities.every((user) => user.password.length >= 32));
    assert.ok(
      session.roles.every((role) => role.password === undefined && role.token === undefined),
    );
    assert.equal(session.password, undefined);
    const info = await auth("get", "/api/showcase/session", session.token).expect(200);
    assert.equal(info.body.currentRoleId, findRole(session, "buyer").id);
    assert.equal(info.body.roles.length, 5);
  });

  it("seeds exactly two sample agencies and six sale/rental listings with explicit minor-unit prices and photos", async () => {
    const session = await start();
    const browse = await marketplace("get", "/listings", session.token).expect(200);
    assert.equal(browse.body.meta.total, 6);
    assert.equal(browse.body.data.length, 6);
    assert.deepEqual([...new Set(browse.body.data.map((item) => item.country))].sort(), [
      "DE",
      "EG",
    ]);
    assert.deepEqual([...new Set(browse.body.data.map((item) => item.offerType))].sort(), [
      "rent",
      "sale",
    ]);
    assert.equal(new Set(browse.body.data.map((item) => item.agency._id)).size, 2);
    for (const item of browse.body.data) {
      assert.ok(Number.isSafeInteger(item.price) && item.price > 0);
      assert.ok(["EGP", "EUR"].includes(item.currency));
      assert.ok(item.images.length >= 1);
      if (item.offerType === "rent") assert.ok(item.rentPeriod);
    }
    const buyerLeads = await marketplace("get", "/inquiries", session.token).expect(200);
    assert.equal(buyerLeads.body.meta.total, 1);
  });

  it("switches among its own buyer, agency owner and agent identities without elevating platform privileges", async () => {
    const session = await start();
    const egypt = await switchRole(session, "egypt");
    const agency = await ownAgency(egypt.token);
    assert.equal(agency.country, "EG");
    await marketplace("patch", `/agencies/${agency._id}`, egypt.token)
      .send({ status: "active" })
      .expect(403);
    await marketplace("get", "/agencies?review=pending", egypt.token).expect(403);
    const germany = await switchRole(egypt, "germany");
    assert.equal((await ownAgency(germany.token)).country, "DE");
    const agent = await switchRole(germany, "agent");
    const memberships = await marketplace("get", "/agencies", agent.token).expect(200);
    assert.equal(memberships.body.data[0].role, "agent");
    await marketplace("get", `/agencies/${agency._id}/members`, agent.token).expect(403);
    const info = await auth("get", "/api/showcase/session", agent.token).expect(200);
    assert.equal(info.body.currentRoleId, findRole(session, "agent").id);
  });

  it("isolates two visitors across public browsing, private inboxes, role switching and agency membership", async () => {
    const first = await start();
    const second = await start();
    const firstBrowse = await marketplace("get", "/listings", first.token).expect(200);
    const secondBrowse = await marketplace("get", "/listings", second.token).expect(200);
    assert.equal(firstBrowse.body.meta.total, 6);
    assert.equal(secondBrowse.body.meta.total, 6);
    const firstIds = new Set(firstBrowse.body.data.map((item) => item._id));
    assert.ok(secondBrowse.body.data.every((item) => !firstIds.has(item._id)));
    await marketplace("get", `/listings/${firstBrowse.body.data[0]._id}`, second.token).expect(404);
    await marketplace("post", `/listings/${firstBrowse.body.data[0]._id}/inquiries`, second.token)
      .send({ message: "Cross-session inquiry" })
      .expect(404);
    await auth("post", "/api/showcase/role", first.token)
      .send({ userId: findRole(second, "egypt").id })
      .expect(403);
    const ownerFirst = await switchRole(first, "egypt");
    const ownerSecond = await switchRole(second, "egypt");
    const agencyFirst = await ownAgency(ownerFirst.token);
    const agencySecond = await ownAgency(ownerSecond.token);
    await marketplace("get", `/agencies/${agencyFirst._id}/inquiries`, ownerSecond.token).expect(
      403,
    );
    const privateFirst = await marketplace(
      "get",
      `/agencies/${agencyFirst._id}/listings`,
      ownerFirst.token,
    ).expect(200);
    await marketplace(
      "patch",
      `/agencies/${agencySecond._id}/listings/${privateFirst.body.data[0]._id}`,
      ownerSecond.token,
    )
      .send({ version: privateFirst.body.data[0].version, title: "Cross-session edit" })
      .expect(404);
    const foreignAgent = await User.findById(findRole(second, "agent").id);
    const membership = await marketplace(
      "put",
      `/agencies/${agencyFirst._id}/members`,
      ownerFirst.token,
    ).send({ email: foreignAgent.email, role: "agent" });
    assert.ok([403, 404].includes(membership.status));
    const members = await marketplace(
      "get",
      `/agencies/${agencyFirst._id}/members`,
      ownerFirst.token,
    ).expect(200);
    assert.ok(members.body.data.every((entry) => entry.user._id !== foreignAgent.id));
    const firstInquiries = await marketplace("get", "/inquiries", first.token).expect(200);
    const secondInquiries = await marketplace("get", "/inquiries", second.token).expect(200);
    assert.notEqual(firstInquiries.body.data[0]._id, secondInquiries.body.data[0]._id);
  });

  it("keeps real-mode users and records separate from every showcase identity", async () => {
    const session = await start();
    const owner = await switchRole(session, "egypt");
    const showcaseAgency = await ownAgency(owner.token);
    const real = await User.create({
      name: "Isolated real-mode fixture",
      email: "real-fixture@example.com",
      password: "unusable-test-only-password",
      role: "user",
      emailVerifiedAt: new Date(),
    });
    const realToken = jwt.sign({ id: real.id }, process.env.JWT_SECRET, { expiresIn: "1h" });
    const realAgency = await Agency.create({
      name: "Real-mode agency fixture",
      country: "EG",
      owner: real._id,
      members: [{ user: real._id, role: "owner" }],
      status: "active",
    });
    const realListing = await Listing.create({
      ...validListing("EG", "REAL-001"),
      agency: realAgency._id,
      status: "published",
      marketingAuthorized: true,
      images: ["uploads/real-fixture.png"],
    });
    const realBrowse = await marketplace("get", "/listings", realToken).expect(200);
    assert.deepEqual(
      realBrowse.body.data.map((item) => item._id),
      [realListing.id],
    );
    const demoBrowse = await marketplace("get", "/listings", session.token).expect(200);
    assert.equal(demoBrowse.body.meta.total, 6);
    assert.ok(demoBrowse.body.data.every((item) => item._id !== realListing.id));
    await marketplace("get", `/listings/${realListing.id}`, session.token).expect(404);
    await marketplace("get", `/listings/${demoBrowse.body.data[0]._id}`, realToken).expect(404);
    await marketplace("post", `/listings/${realListing.id}/inquiries`, session.token)
      .send({ message: "Demo to real inquiry" })
      .expect(404);
    await marketplace("post", `/listings/${demoBrowse.body.data[0]._id}/inquiries`, realToken)
      .send({ message: "Real to demo inquiry" })
      .expect(404);
    await marketplace("get", `/agencies/${showcaseAgency._id}/members`, realToken).expect(403);
    await marketplace("get", `/agencies/${realAgency.id}/members`, owner.token).expect(403);
    const addReal = await marketplace(
      "put",
      `/agencies/${showcaseAgency._id}/members`,
      owner.token,
    ).send({ email: real.email, role: "agent" });
    assert.ok([403, 404].includes(addReal.status));
    const demoBuyer = await User.findById(findRole(session, "buyer").id);
    const addDemo = await marketplace("put", `/agencies/${realAgency.id}/members`, realToken).send({
      email: demoBuyer.email,
      role: "agent",
    });
    assert.ok([403, 404].includes(addDemo.status));
    await auth("get", "/api/showcase/session", realToken).expect(403);
  });

  it("revokes the whole session and all previously issued role tokens when a visitor ends it", async () => {
    const session = await start();
    const owner = await switchRole(session, "egypt");
    const agent = await switchRole(owner, "agent");
    await auth("delete", "/api/showcase/session", owner.token).expect(204);
    for (const token of [session.token, owner.token, agent.token]) {
      await marketplace("get", "/listings", token).expect(401);
      await auth("get", "/api/showcase/session", token).expect(401);
    }
    const replacement = await start();
    assert.ok(replacement.roles.every((role) => !session.roles.some((old) => old.id === role.id)));
    await marketplace("get", "/listings", replacement.token).expect(200);
  });

  it("rejects expired showcase bearer tokens even before TTL data cleanup runs", async () => {
    const session = await start();
    const user = await User.findById(findRole(session, "buyer").id);
    const Session = require("../models/ShowcaseSession");
    await Session.updateOne({ _id: user.showcaseSession }, { $set: { expiresAt: new Date(0) } });
    await marketplace("get", "/listings", session.token).expect(401);
    await auth("post", "/api/showcase/role", session.token)
      .send({ userId: findRole(session, "egypt").id })
      .expect(401);
  });

  it("blocks showcase access to legacy catalog and account mail endpoints", async () => {
    const session = await start();
    for (const route of [
      "/api/unit/list",
      "/api/project/list",
      "/api/developer/list",
      "/api/zone/list",
    ]) {
      await auth("get", route, session.token).expect(403);
    }
    for (const route of [
      "/api/users/request-verification",
      "/api/users/forgot-password",
      "/api/users/forgot-password/",
      "/api/users/FORGOT-PASSWORD",
    ]) {
      await auth("post", route, session.token)
        .send(
          route.toLowerCase().includes("forgot-password")
            ? { email: "fictional@example.invalid" }
            : {},
        )
        .expect(403);
    }
    const before = await mongoose.connection.collection("accountmails").countDocuments({});
    assert.equal(before, 0);
  });

  it("allows ten newly created listings per session in addition to all six seed listings", async () => {
    const session = await start();
    const owner = await switchRole(session, "egypt");
    const agency = await ownAgency(owner.token);
    for (let index = 0; index < 10; index += 1)
      await newListing(owner.token, agency, `NEW-${index}`);
    await marketplace("post", `/agencies/${agency._id}/listings`, owner.token)
      .send(validListing("EG", "NEW-11"))
      .expect(429);
    const own = await marketplace(
      "get",
      `/agencies/${agency._id}/listings?limit=50`,
      owner.token,
    ).expect(200);
    assert.ok(own.body.data.length >= 10);
    const otherOwner = await switchRole(session, "germany");
    const otherAgency = await ownAgency(otherOwner.token);
    await marketplace("post", `/agencies/${otherAgency._id}/listings`, otherOwner.token)
      .send(validListing("DE", "SHARED-QUOTA"))
      .expect(429);
  });

  it("scopes uploaded image paths to the session and enforces a one MiB photo limit", async () => {
    const session = await start();
    const owner = await switchRole(session, "egypt");
    const agency = await ownAgency(owner.token);
    const listing = await newListing(owner.token, agency);
    const oversized = Buffer.alloc(1024 * 1024 + 1);
    png.copy(oversized);
    await upload(owner.token, agency, listing, oversized).expect(413);
    const good = await upload(owner.token, agency, listing).expect(200);
    const user = await User.findById(findRole(session, "buyer").id);
    assert.ok(good.body.images[0].startsWith(`uploads/showcase/${user.showcaseSession}/`));
    const asset = await request(app).get(`/${good.body.images[0]}`).expect(200);
    assert.deepEqual(asset.body, png);
  });

  it("shares the twenty-upload session budget across galleries without charging seeded images", async () => {
    const session = await start();
    const owner = await switchRole(session, "egypt");
    const agency = await ownAgency(owner.token);
    const listings = [];
    for (let index = 0; index < 3; index += 1)
      listings.push(await newListing(owner.token, agency, `GALLERY-${index}`));
    for (let index = 0; index < 20; index += 1) {
      const gallery = Math.floor(index / 10);
      const response = await upload(owner.token, agency, listings[gallery]).expect(200);
      listings[gallery] = response.body;
    }
    await upload(owner.token, agency, listings[2]).expect(429);
    const own = await marketplace(
      "get",
      `/agencies/${agency._id}/listings/${listings[2]._id}`,
      owner.token,
    ).expect(200);
    assert.deepEqual(own.body.images, []);
  });

  it("gates session creation behind explicit flags and rejects caller-selected fixture privileges", async () => {
    await request(app)
      .post("/api/showcase/sessions")
      .send({
        role: "admin",
        expiresAt: "2099-01-01",
        userId: new mongoose.Types.ObjectId().toString(),
      })
      .expect(400);
    process.env.SHOWCASE_ENABLED = "false";
    try {
      const disabled = require("../app").createApp();
      await request(disabled).post("/api/showcase/sessions").expect(404);
    } finally {
      process.env.SHOWCASE_ENABLED = "true";
    }
  });

  it("validates showcase-only production startup without requiring a real email provider", () => {
    const { config, validateStartup } = require("../lib/config");
    const base = {
      NODE_ENV: "production",
      SHOWCASE_ENABLED: "true",
      SHOWCASE_ONLY: "true",
      CLIENT_URL: "https://portfolio.example.com",
      UPLOAD_DIR: "/tmp/isolated-showcase-startup",
      JWT_SECRET: "S".repeat(48),
      MONGO_URL: "mongodb://example.invalid/showcase?replicaSet=rs0",
      MARKETPLACE_COUNTRIES: "EG,DE",
    };
    assert.doesNotThrow(() => validateStartup(base));
    assert.throws(
      () => validateStartup({ ...base, SHOWCASE_ONLY: "false" }),
      /RESEND|EMAIL|recovery/i,
    );
    for (const flags of [
      { SHOWCASE_ENABLED: "yes" },
      { SHOWCASE_ONLY: "1" },
      { SHOWCASE_ENABLED: "false", SHOWCASE_ONLY: "true" },
    ])
      assert.throws(() => config({ ...base, ...flags }));
    assert.throws(() => validateStartup({ ...base, MARKETPLACE_COUNTRIES: "" }), /countr/i);
    assert.throws(() => validateStartup({ ...base, MARKETPLACE_COUNTRIES: "ZZ" }), /country/i);
    assert.throws(
      () => validateStartup({ ...base, MARKETPLACE_COUNTRIES: "EG" }),
      /EG.*DE|countr/i,
    );
    assert.throws(
      () => validateStartup({ ...base, CLIENT_URL: "http://portfolio.example.com" }),
      /HTTPS/,
    );
  });

  it("disables real registration, login, email endpoints and real bearer identities in showcase-only mode", async () => {
    const session = await start();
    const real = await User.create({
      name: "Real user fixture",
      email: "real@example.com",
      password: "unusable-test-only-password",
      role: "user",
      emailVerifiedAt: new Date(),
    });
    const realToken = jwt.sign({ id: real.id }, process.env.JWT_SECRET, { expiresIn: "1h" });
    process.env.SHOWCASE_ONLY = "true";
    try {
      const only = require("../app").createApp();
      for (const route of [
        "register",
        "login",
        "forgot-password",
        "reset-password",
        "request-verification",
        "verify-email",
      ]) {
        const response = await request(only)
          .post(`/api/users/${route}`)
          .send({ email: real.email, password: "not-a-real-password" });
        assert.ok(
          [401, 403, 404].includes(response.status),
          `real ${route} unexpectedly returned ${response.status}`,
        );
      }
      const denied = await request(only)
        .get("/api/marketplace/listings")
        .set("Authorization", `Bearer ${realToken}`);
      assert.ok([401, 403].includes(denied.status));
      await request(only)
        .get("/api/marketplace/listings")
        .set("Authorization", `Bearer ${session.token}`)
        .expect(200);
    } finally {
      process.env.SHOWCASE_ONLY = "false";
    }
  });

  it("limits anonymous session starts to ten per IP per hour without creating extra fixtures", async (t) => {
    // One fixed-window test must not change buckets if CI happens to cross an hour.
    // Keep expiry safely ahead of MongoDB's real TTL clock as well.
    t.mock.timers.enable({ apis: ["Date"], now: Date.now() + 2 * 3600000 });
    t.after(() => t.mock.timers.reset());
    for (let index = 0; index < 10; index += 1) await start();
    await request(app).post("/api/showcase/sessions").expect(429);
    const Session = require("../models/ShowcaseSession");
    assert.equal(await Session.countDocuments({}), 10);
    assert.equal(await User.countDocuments({ showcaseSession: { $ne: null } }), 50);
    t.mock.timers.tick(3600000);
    await start();
    assert.equal(
      await Session.countDocuments({}),
      11,
      "A new fixed-hour bucket renews the start allowance",
    );
  });

  it("enforces the fifty active-session server cap without reserving orphan fixtures", async () => {
    const Session = require("../models/ShowcaseSession");
    await Session.insertMany(
      Array.from({ length: 50 }, (_, slot) => ({
        slot,
        expiresAt: new Date(Date.now() + 3600000),
        roles: [],
      })),
    );
    await request(app).post("/api/showcase/sessions").expect(429);
    assert.equal(await Session.countDocuments({}), 50);
    assert.equal(await User.countDocuments({}), 0);
    assert.equal(await Agency.countDocuments({}), 0);
  });

  it("allocates independent sessions when anonymous starts race for the same free slot", async () => {
    const responses = await Promise.all([
      request(app).post("/api/showcase/sessions"),
      request(app).post("/api/showcase/sessions"),
    ]);
    assert.ok(responses.every((response) => response.status === 201));
    const first = responses[0].body;
    const second = responses[1].body;
    assert.ok(first.roles.every((role) => !second.roles.some((other) => other.id === role.id)));
    const Session = require("../models/ShowcaseSession");
    assert.equal(await Session.countDocuments({}), 2);
    assert.equal(await User.countDocuments({}), 10);
    assert.equal(await Listing.countDocuments({}), 12);
  });

  it("cleans expired fixtures and scoped uploads while preserving active sessions and real-mode files", async () => {
    const first = await start();
    const second = await start();
    const firstOwner = await switchRole(first, "egypt");
    const secondOwner = await switchRole(second, "egypt");
    const firstAgency = await ownAgency(firstOwner.token);
    const secondAgency = await ownAgency(secondOwner.token);
    const firstListing = await newListing(firstOwner.token, firstAgency);
    const secondListing = await newListing(secondOwner.token, secondAgency);
    const firstImage = (await upload(firstOwner.token, firstAgency, firstListing).expect(200)).body
      .images[0];
    const secondImage = (await upload(secondOwner.token, secondAgency, secondListing).expect(200))
      .body.images[0];
    const firstUser = await User.findById(findRole(first, "buyer").id);
    const secondUser = await User.findById(findRole(second, "buyer").id);
    const Session = require("../models/ShowcaseSession");
    const marker = path.join(uploads, "real-mode-retention-marker.txt");
    await fs.writeFile(marker, "keep real-mode data");
    await Session.updateOne(
      { _id: firstUser.showcaseSession },
      { $set: { expiresAt: new Date(0) } },
    );
    await require("../services/showcase").cleanupExpired();
    assert.equal(await Session.findById(firstUser.showcaseSession), null);
    assert.equal(await User.countDocuments({ showcaseSession: firstUser.showcaseSession }), 0);
    assert.equal(await Agency.countDocuments({ showcaseSession: firstUser.showcaseSession }), 0);
    assert.equal(await Listing.countDocuments({ showcaseSession: firstUser.showcaseSession }), 0);
    assert.equal(
      await mongoose.connection
        .collection("inquiries")
        .countDocuments({ agency: new mongoose.Types.ObjectId(firstAgency._id) }),
      0,
    );
    assert.equal(
      await mongoose.connection
        .collection("marketplaceauditevents")
        .countDocuments({ agency: new mongoose.Types.ObjectId(firstAgency._id) }),
      0,
    );
    const absolute = (publicPath) => path.join(uploads, publicPath.replace(/^uploads\//, ""));
    await assert.rejects(fs.access(absolute(firstImage)), { code: "ENOENT" });
    assert.deepEqual(await fs.readFile(absolute(secondImage)), png);
    assert.equal(await fs.readFile(marker, "utf8"), "keep real-mode data");
    assert.ok(await Session.findById(secondUser.showcaseSession));
    await marketplace("get", "/listings", second.token).expect(200);
  });

  it("lets the seeded agency reviewer approve same-session applicants without granting platform administrator rights", async () => {
    const session = await start();
    const applicant = await marketplace("post", "/agencies", session.token)
      .send({ name: "Fictional applicant agency", country: "EG" })
      .expect(201);
    assert.equal(applicant.body.status, "pending");
    const reviewer = await switchRole(session, "reviewer");
    const identity = await User.findById(findRole(session, "reviewer").id);
    assert.equal(identity.role, "user");
    assert.equal(identity.showcaseReviewer, true);
    const profile = await auth("get", "/api/users/profile", reviewer.token).expect(200);
    assert.equal(profile.body.canReviewAgencies, true);
    const queue = await marketplace("get", "/agencies?review=pending", reviewer.token).expect(200);
    assert.ok(queue.body.data.some((entry) => entry.agency._id === applicant.body._id));
    await marketplace("patch", `/agencies/${applicant.body._id}`, reviewer.token)
      .send({ status: "active" })
      .expect(200);
    const own = await marketplace("get", "/agencies", session.token).expect(200);
    assert.equal(own.body.data[0].agency.status, "active");
    await auth("get", "/api/developer/list", reviewer.token).expect(403);
    const owner = await switchRole(session, "egypt");
    const ownerProfile = await auth("get", "/api/users/profile", owner.token).expect(200);
    assert.equal(ownerProfile.body.canReviewAgencies, false);
  });

  it("scopes reviewer decisions to its own showcase and never promotes arbitrary users through client fields or JWT claims", async () => {
    const first = await start();
    const second = await start();
    const reviewer = await switchRole(first, "reviewer");
    const secondApplicant = await marketplace("post", "/agencies", second.token)
      .send({ name: "Another visitor applicant", country: "EG" })
      .expect(201);
    await marketplace("patch", `/agencies/${secondApplicant.body._id}`, reviewer.token)
      .send({ status: "active" })
      .expect(404);
    const real = await User.create({
      name: "Real-mode reviewer flag fixture",
      email: "real-reviewer@example.com",
      password: "unusable-test-only-password",
      role: "user",
      emailVerifiedAt: new Date(),
      showcaseReviewer: true,
    });
    const realAgency = await Agency.create({
      name: "Real pending agency fixture",
      country: "EG",
      owner: real._id,
      members: [{ user: real._id, role: "owner" }],
      status: "pending",
    });
    await marketplace("patch", `/agencies/${realAgency.id}`, reviewer.token)
      .send({ status: "active" })
      .expect(404);
    const realToken = jwt.sign({ id: real.id }, process.env.JWT_SECRET, { expiresIn: "1h" });
    await marketplace("patch", `/agencies/${realAgency.id}`, realToken)
      .send({ status: "active" })
      .expect(403);
    const buyerId = findRole(first, "buyer").id;
    const forgedClaims = jwt.sign(
      { id: buyerId, role: "admin", showcaseReviewer: true },
      process.env.JWT_SECRET,
      { expiresIn: "1h" },
    );
    await marketplace("get", "/agencies?review=pending", forgedClaims).expect(403);
    await marketplace("post", "/agencies", first.token)
      .send({ name: "Injected reviewer", country: "EG", showcaseReviewer: true })
      .expect(400);
    await request(app)
      .post("/api/users/register")
      .send({
        name: "Injected account",
        email: "injected@example.com",
        password: "valid-test-password",
        showcaseReviewer: true,
      })
      .expect(400);
    assert.equal(await User.countDocuments({ email: "injected@example.com" }), 0);
    assert.equal((await User.findById(buyerId)).showcaseReviewer, false);
    assert.equal((await Agency.findById(secondApplicant.body._id)).status, "pending");
    assert.equal((await Agency.findById(realAgency.id)).status, "pending");
  });

  it("rejects showcase agency registration outside the seeded Egypt and Germany countries", async () => {
    const session = await start();
    await marketplace("post", "/agencies", session.token)
      .send({ name: "Fictional unsupported-country agency", country: "FR" })
      .expect(400);
    const owned = await marketplace("get", "/agencies", session.token).expect(200);
    assert.deepEqual(owned.body.data, []);
  });

  it("blocks review and publication for legacy or manipulated showcase agencies outside sample countries", async () => {
    const session = await start();
    const owner = await switchRole(session, "egypt");
    const agency = await ownAgency(owner.token);
    const identity = await User.findById(findRole(session, "egypt").id);
    await Agency.updateOne({ _id: agency._id }, { $set: { country: "FR", status: "pending" } });
    const reviewer = await switchRole(session, "reviewer");
    await marketplace("patch", `/agencies/${agency._id}`, reviewer.token)
      .send({ status: "active" })
      .expect(403);
    assert.equal((await Agency.findById(agency._id)).status, "pending");
    // Simulate an old invalid record already approved before the boundary was enforced.
    await Agency.updateOne({ _id: agency._id }, { $set: { status: "active" } });
    const legacy = await Listing.create({
      ...validListing("FR", "LEGACY-FR"),
      city: "Paris",
      agency: agency._id,
      showcaseSession: identity.showcaseSession,
      status: "draft",
      images: ["assets/showcase/property.jpg"],
    });
    await marketplace("patch", `/agencies/${agency._id}/listings/${legacy.id}`, owner.token)
      .send({ version: legacy.version, status: "published", marketingAuthorized: true })
      .expect(403);
    assert.equal((await Listing.findById(legacy.id)).status, "draft");
    await Listing.updateOne(
      { _id: legacy._id },
      { $set: { status: "published", marketingAuthorized: true } },
    );
    await marketplace("get", `/listings/${legacy.id}`, session.token).expect(404);
    await marketplace("post", `/listings/${legacy.id}/inquiries`, session.token)
      .send({ message: "Unsupported country inquiry" })
      .expect(404);
    const visible = await marketplace("get", "/listings?country=FR", session.token).expect(200);
    assert.deepEqual(visible.body.data, []);
  });
  it("stores photos remotely, isolates cleanup and retains failed or pending cleanup for retry", async () => {
    const originalFetch = global.fetch;
    process.env.UPLOAD_STORAGE = "cloudinary";
    process.env.CLOUDINARY_CLOUD_NAME = "test-cloud";
    process.env.CLOUDINARY_API_KEY = "1234";
    process.env.CLOUDINARY_API_SECRET = "private-secret";
    const deleted = [];
    let failDestroy = false;
    global.fetch = async (url, options) => {
      const publicId = options.body.get("public_id");
      if (url.endsWith("/destroy")) {
        if (failDestroy) return Response.json({}, { status: 503 });
        deleted.push(publicId);
        return Response.json({ result: "ok" });
      }
      return Response.json({
        public_id: publicId,
        secure_url: `https://res.cloudinary.com/test-cloud/image/upload/v1/${publicId}.png`,
      });
    };
    const Asset = require("../models/UploadAsset");
    const sessions = require("../services/showcase");
    try {
      const first = await start(),
        second = await start();
      const owner = await switchRole(first, "egypt");
      const agency = await ownAgency(owner.token);
      const listing = (await marketplace("get", `/agencies/${agency._id}/listings`, owner.token))
        .body.data[0];
      const route = `/agencies/${agency._id}/listings/${listing._id}/images`;
      const uploaded = await marketplace("post", route, owner.token)
        .field("version", String(listing.version))
        .attach("image", png, "test.png")
        .expect(200);
      assert.match(uploaded.body.images.at(-1), /^https:\/\/res.cloudinary.com\/test-cloud\//);
      assert.equal(await Asset.countDocuments(), 1);
      // A stale write deletes the new external file, preserving the committed one.
      await marketplace("post", route, owner.token)
        .field("version", String(listing.version))
        .attach("image", png, "stale.png")
        .expect(409);
      assert.equal(deleted.length, 1);
      assert.equal(await Asset.countDocuments(), 1);
      const id = (await User.findById(first.roles[0].id)).showcaseSession;
      const otherId = (await User.findById(second.roles[0].id)).showcaseSession;
      const pending = await Asset.create({
        publicId: `real-estate/showcase/${id}/pending`,
        showcaseSession: id,
        pendingUntil: new Date(Date.now() + 60000),
      });
      await assert.rejects(sessions.end(await User.findById(first.roles[0].id)));
      assert.ok(await sessions.Session.findById(id));
      await Asset.updateOne({ _id: pending._id }, { $set: { pendingUntil: new Date(0) } });
      failDestroy = true;
      assert.equal((await sessions.cleanupExpired()).failed, 1);
      assert.ok(await sessions.Session.findById(id));
      assert.equal((await start()).roles.length, 5);
      failDestroy = false;
      await sessions.cleanupExpired();
      assert.equal(await Asset.countDocuments({ showcaseSession: id }), 0);
      assert.equal(await sessions.Session.findById(id), null);
      assert.ok(await sessions.Session.findById(otherId));
      assert.ok(deleted.every((publicId) => publicId.includes(String(id))));
    } finally {
      global.fetch = originalFetch;
      delete process.env.UPLOAD_STORAGE;
      delete process.env.CLOUDINARY_CLOUD_NAME;
      delete process.env.CLOUDINARY_API_KEY;
      delete process.env.CLOUDINARY_API_SECRET;
    }
  });
  it("a pending photo in an expired workspace does not block unrelated visitors or other cleanup", async () => {
    const first = await start(),
      other = await start();
    const sessions = require("../services/showcase");
    const Asset = require("../models/UploadAsset");
    const id = (await User.findById(first.roles[0].id)).showcaseSession;
    const otherId = (await User.findById(other.roles[0].id)).showcaseSession;
    await Asset.create({
      publicId: "real-estate/pending",
      showcaseSession: id,
      pendingUntil: new Date(Date.now() + 60000),
    });
    await sessions.Session.updateMany(
      { _id: { $in: [id, otherId] } },
      { $set: { expiresAt: new Date(0) } },
    );
    const third = await start();
    assert.equal(third.roles.length, 5);
    assert.ok(await sessions.Session.findById(id));
    assert.equal(await sessions.Session.findById(otherId), null);
  });
  it("protects daily maintenance with the configured bearer secret", async () => {
    process.env.CRON_SECRET = "maintenance-test-secret";
    try {
      await request(app).get("/internal/maintenance").expect(401);
      await request(app)
        .get("/internal/maintenance")
        .set("Authorization", "Bearer wrong")
        .expect(401);
      await request(app)
        .get("/internal/maintenance")
        .set("Authorization", "Bearer maintenance-test-secret")
        .expect(200);
    } finally {
      delete process.env.CRON_SECRET;
    }
  });
});
