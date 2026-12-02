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
const png = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jN1sAAAAASUVORK5CYII=",
  "base64",
);
const base = "/api/marketplace";
let app;
let mongo;
let uploads;
let users;
let tokens;
const record = (body, kind) => body[kind] || body.data || body;
const api = (method, route, actor = "ownerA") =>
  request(app)[method](`${base}${route}`).set("Authorization", `Bearer ${tokens[actor]}`);
const validListing = (overrides = {}) => ({
  reference: "CAIRO-001",
  title: "Garden apartment",
  description: "A spacious apartment advertised by an authorized agency.",
  country: "EG",
  city: "Cairo",
  address: "10 Example Street",
  propertyType: "apartment",
  offerType: "sale",
  price: 125000000,
  currency: "EGP",
  area: 120,
  areaUnit: "sqm",
  bedrooms: 2,
  bathrooms: 1,
  ...overrides,
});
async function agency(actor = "ownerA", active = true, fields = {}) {
  const created = await api("post", "/agencies", actor)
    .send({ name: `Agency ${actor}`, country: "EG", ...fields })
    .expect(201);
  const item = record(created.body, "agency");
  assert.ok(item._id, "agency creation must return its identifier");
  if (active)
    await api("patch", `/agencies/${item._id}`, "admin").send({ status: "active" }).expect(200);
  return item;
}
async function listing(agencyId, actor = "ownerA", fields = {}) {
  const response = await api("post", `/agencies/${agencyId}/listings`, actor)
    .send(validListing(fields))
    .expect(201);
  const item = record(response.body, "listing");
  assert.ok(item._id);
  assert.equal(typeof item.version, "number");
  return item;
}
async function image(agencyId, item, actor = "ownerA") {
  const response = await api("post", `/agencies/${agencyId}/listings/${item._id}/images`, actor)
    .field("version", String(item.version))
    .attach("image", png, { filename: "apartment.png", contentType: "image/png" })
    .expect(200);
  return record(response.body, "listing");
}
async function published(agencyId, actor = "ownerA", fields = {}) {
  let item = await listing(agencyId, actor, fields);
  item = await image(agencyId, item, actor);
  const response = await api("patch", `/agencies/${agencyId}/listings/${item._id}`, actor)
    .send({ version: item.version, status: "published", marketingAuthorized: true })
    .expect(200);
  return record(response.body, "listing");
}
async function inquiry(item, actor = "buyer", message = "Please contact me to arrange a viewing.") {
  const response = await api("post", `/listings/${item._id}/inquiries`, actor)
    .send({ message })
    .expect(201);
  return record(response.body, "inquiry");
}

describe(
  "multi-agency marketplace authorization and business rules",
  { concurrency: false },
  () => {
    before(async () => {
      process.env.NODE_ENV = "test";
      process.env.JWT_SECRET = "isolated-marketplace-regression-tests-only";
      uploads = await fs.mkdtemp(path.join(os.tmpdir(), "real-estate-marketplace-tests-"));
      process.env.UPLOAD_DIR = uploads;
      mongo = await MongoMemoryReplSet.create({
        replSet: { count: 1, storageEngine: "wiredTiger" },
      });
      await mongoose.connect(mongo.getUri(), { dbName: "isolated_marketplace_tests" });
      app = require("../app");
      await Promise.all(Object.values(mongoose.models).map((model) => model.init()));
    });
    beforeEach(async () => {
      await Promise.all(
        Object.values(mongoose.connection.collections).map((collection) =>
          collection.deleteMany({}),
        ),
      );
      users = {};
      tokens = {};
      for (const actor of ["ownerA", "ownerB", "agentA", "buyer", "otherBuyer", "admin"]) {
        users[actor] = await User.create({
          name: `Test ${actor}`,
          email: `${actor.toLowerCase()}@example.com`,
          password: "unused-test-hash",
          role: actor === "admin" ? "admin" : "user",
        });
        tokens[actor] = jwt.sign({ id: users[actor].id }, process.env.JWT_SECRET, {
          algorithm: "HS256",
        });
      }
    });
    after(async () => {
      await mongoose.disconnect();
      if (mongo) await mongo.stop();
      if (uploads) await fs.rm(uploads, { recursive: true, force: true });
    });

    it("requires authentication for marketplace browsing and agency registration", async () => {
      await request(app).get(`${base}/listings`).expect(401);
      await request(app)
        .post(`${base}/agencies`)
        .send({ name: "Agency", country: "EG" })
        .expect(401);
    });

    it("registers a pending agency and owner membership atomically without granting platform admin", async () => {
      const item = await agency("ownerA", false);
      assert.equal(item.status, "pending");
      const memberships = await api("get", "/agencies").expect(200);
      assert.equal(memberships.body.data.length, 1);
      assert.equal(memberships.body.data[0].agency._id, item._id);
      assert.equal(memberships.body.data[0].role, "owner");
      assert.equal((await User.findById(users.ownerA.id)).role, "user");
      await api("post", "/agencies")
        .send({ name: "Second owned agency", country: "EG" })
        .expect(409);
      const after = await api("get", "/agencies").expect(200);
      assert.equal(after.body.data.length, 1);
      await api("patch", `/agencies/${item._id}`).send({ status: "active" }).expect(403);
    });

    it("restricts pending review to platform administrators and validates ISO agency countries", async () => {
      const item = await agency("ownerA", false);
      await api("get", "/agencies?review=pending", "buyer").expect(403);
      const review = await api("get", "/agencies?review=pending", "admin").expect(200);
      assert.ok(review.body.data.some((entry) => (entry.agency || entry)._id === item._id));
      for (const country of ["ZZ", "Egypt", "", "eg"])
        await api("post", "/agencies", "ownerB")
          .send({ name: "Invalid agency", country })
          .expect(400);
    });

    it("lets owners add registered agents by exact email and revoke access immediately", async () => {
      const item = await agency();
      await api("put", `/agencies/${item._id}/members`)
        .send({ email: users.agentA.email, role: "agent" })
        .expect(200);
      const members = await api("get", `/agencies/${item._id}/members`).expect(200);
      assert.equal(members.body.data.length, 2);
      assert.ok(
        members.body.data.some(
          (entry) => entry.user._id === users.agentA.id && entry.role === "agent",
        ),
      );
      assert.ok(members.body.data.every((entry) => entry.user.password === undefined));
      await api("get", `/agencies/${item._id}/listings`, "agentA").expect(200);
      await api("delete", `/agencies/${item._id}/members/${users.agentA.id}`).expect(204);
      await api("get", `/agencies/${item._id}/listings`, "agentA").expect(403);
      await api("get", `/agencies/${item._id}/inquiries`, "agentA").expect(403);
      await api("delete", `/agencies/${item._id}/members/${users.ownerA.id}`).expect(409);
    });

    it("blocks agent staff management, platform-role escalation and cross-agency membership inspection", async () => {
      const first = await agency();
      const second = await agency("ownerB");
      await api("put", `/agencies/${first._id}/members`)
        .send({ email: users.agentA.email, role: "agent" })
        .expect(200);
      await api("put", `/agencies/${first._id}/members`, "agentA")
        .send({ email: users.buyer.email, role: "agent" })
        .expect(403);
      await api("put", `/agencies/${first._id}/members`)
        .send({ email: users.buyer.email, role: "owner" })
        .expect(400);
      await api("get", `/agencies/${second._id}/members`).expect(403);
      await api(
        "get",
        `/agencies/${first._id}/members?email=otherbuyer@example.com`,
        "buyer",
      ).expect(403);
    });

    it("creates drafts hidden from public browsing and cannot publish without authorization and an image", async () => {
      const owner = await agency();
      let item = await listing(owner._id);
      assert.equal(item.status, "draft");
      await api("get", `/listings/${item._id}`, "buyer").expect(404);
      const publicList = await api("get", "/listings", "buyer").expect(200);
      assert.deepEqual(publicList.body.data, []);
      await api("patch", `/agencies/${owner._id}/listings/${item._id}`)
        .send({ version: item.version, status: "published", marketingAuthorized: true })
        .expect(400);
      item = await image(owner._id, item);
      await api("patch", `/agencies/${owner._id}/listings/${item._id}`)
        .send({ version: item.version, status: "published" })
        .expect(400);
      const publicized = await api("patch", `/agencies/${owner._id}/listings/${item._id}`)
        .send({ version: item.version, status: "published", marketingAuthorized: true })
        .expect(200);
      const shown = await api("get", `/listings/${item._id}`, "buyer").expect(200);
      assert.equal(record(shown.body, "listing").title, item.title);
      assert.equal(record(shown.body, "listing").marketingAuthorized, undefined);
      assert.equal(record(publicized.body, "listing").status, "published");
    });

    it("prevents pending publication and suspension hides public listings and disables listing mutations", async () => {
      const pending = await agency("ownerA", false);
      let draft = await listing(pending._id);
      draft = await image(pending._id, draft);
      await api("patch", `/agencies/${pending._id}/listings/${draft._id}`)
        .send({ version: draft.version, status: "published", marketingAuthorized: true })
        .expect(403);
      await api("patch", `/agencies/${pending._id}`, "admin")
        .send({ status: "active" })
        .expect(200);
      const item = await published(pending._id, "ownerA", { reference: "CAIRO-002" });
      await api("patch", `/agencies/${pending._id}`, "admin")
        .send({ status: "suspended" })
        .expect(200);
      await api("get", `/listings/${item._id}`, "buyer").expect(404);
      const publicList = await api("get", "/listings", "buyer").expect(200);
      assert.equal(publicList.body.data.length, 0);
      await api("patch", `/agencies/${pending._id}/listings/${item._id}`)
        .send({ version: item.version, title: "Forbidden edit" })
        .expect(403);
      await api("post", `/agencies/${pending._id}/listings`)
        .send(validListing({ reference: "CAIRO-003" }))
        .expect(403);
    });

    it("rejects cross-tenant listing edits, tenant moves and private collection access", async () => {
      const first = await agency();
      const second = await agency("ownerB");
      const item = await listing(first._id);
      await api("patch", `/agencies/${second._id}/listings/${item._id}`, "ownerB")
        .send({ version: item.version, title: "Tenant takeover" })
        .expect(404);
      await api("get", `/agencies/${first._id}/listings`, "ownerB").expect(403);
      await api("patch", `/agencies/${first._id}/listings/${item._id}`)
        .send({ version: item.version, agency: second._id })
        .expect(400);
      const own = await api("get", `/agencies/${first._id}/listings`).expect(200);
      assert.equal(own.body.data[0].title, item.title);
    });

    it("enforces safe minor-unit prices, explicit recognized currency and country, and structured property fields", async () => {
      const owner = await agency();
      for (const fields of [
        { price: 0 },
        { price: -1 },
        { price: 1.5 },
        { price: Number.MAX_SAFE_INTEGER + 1 },
        { price: null },
        { currency: "ZZZ" },
        { currency: "egp" },
        { country: "ZZ" },
        { country: "DE" },
        { area: 0 },
        { areaUnit: "acres" },
        { propertyType: "castle" },
        { bedrooms: -1 },
        { bathrooms: 1.5 },
        { title: " " },
      ])
        await api("post", `/agencies/${owner._id}/listings`).send(validListing(fields)).expect(400);
      const own = await api("get", `/agencies/${owner._id}/listings`).expect(200);
      assert.equal(own.body.meta.total, 0);
      const normalized = await listing(owner._id, "ownerA", { price: "1000" });
      assert.equal(normalized.price, 1000);
    });

    it("requires rental periods for rent and rejects rental periods on sale listings", async () => {
      const owner = await agency();
      await api("post", `/agencies/${owner._id}/listings`)
        .send(validListing({ offerType: "rent" }))
        .expect(400);
      await api("post", `/agencies/${owner._id}/listings`)
        .send(validListing({ rentPeriod: "month" }))
        .expect(400);
      const rent = await listing(owner._id, "ownerA", { offerType: "rent", rentPeriod: "month" });
      assert.equal(rent.offerType, "rent");
      assert.equal(rent.rentPeriod, "month");
      const sale = await api("patch", `/agencies/${owner._id}/listings/${rent._id}`)
        .send({ version: rent.version, offerType: "sale" })
        .expect(200);
      assert.equal(record(sale.body, "listing").rentPeriod, undefined);
    });

    it("keeps references unique within an agency while permitting the same reference in another agency", async () => {
      const first = await agency();
      const second = await agency("ownerB");
      await listing(first._id);
      await api("post", `/agencies/${first._id}/listings`).send(validListing()).expect(409);
      await listing(second._id, "ownerB");
    });

    it("uses atomic optimistic versions so two concurrent listing edits cannot overwrite each other", async () => {
      const owner = await agency();
      const item = await listing(owner._id);
      const responses = await Promise.all([
        api("patch", `/agencies/${owner._id}/listings/${item._id}`).send({
          version: item.version,
          title: "First edit",
        }),
        api("patch", `/agencies/${owner._id}/listings/${item._id}`).send({
          version: item.version,
          title: "Second edit",
        }),
      ]);
      assert.deepEqual(responses.map((response) => response.status).sort(), [200, 409]);
      const winner = record(responses.find((response) => response.status === 200).body, "listing");
      assert.equal(winner.version, item.version + 1);
      await api("patch", `/agencies/${owner._id}/listings/${item._id}`)
        .send({ title: "Missing version" })
        .expect(400);
    });

    it("enforces listing lifecycle transitions with closed terminal and withdrawn hidden", async () => {
      const owner = await agency();
      const draft = await listing(owner._id);
      await api("patch", `/agencies/${owner._id}/listings/${draft._id}`)
        .send({ version: draft.version, status: "closed" })
        .expect(409);
      let item = await published(owner._id, "ownerA", { reference: "PUBLISHED-1" });
      let response = await api("patch", `/agencies/${owner._id}/listings/${item._id}`)
        .send({ version: item.version, status: "withdrawn" })
        .expect(200);
      item = record(response.body, "listing");
      await api("get", `/listings/${item._id}`, "buyer").expect(404);
      response = await api("patch", `/agencies/${owner._id}/listings/${item._id}`)
        .send({ version: item.version, status: "draft" })
        .expect(200);
      item = record(response.body, "listing");
      response = await api("patch", `/agencies/${owner._id}/listings/${item._id}`)
        .send({ version: item.version, status: "published", marketingAuthorized: true })
        .expect(200);
      item = record(response.body, "listing");
      response = await api("patch", `/agencies/${owner._id}/listings/${item._id}`)
        .send({ version: item.version, status: "closed" })
        .expect(200);
      item = record(response.body, "listing");
      await api("patch", `/agencies/${owner._id}/listings/${item._id}`)
        .send({ version: item.version, status: "draft" })
        .expect(409);
    });

    it("filters marketplace published listings by country, offer, currency, city and literal text with bounded pagination", async () => {
      const owner = await agency();
      await published(owner._id);
      await published(owner._id, "ownerA", {
        reference: "RENT-1",
        title: "Monthly studio",
        offerType: "rent",
        rentPeriod: "month",
        currency: "USD",
      });
      const response = await api(
        "get",
        "/listings?country=EG&offerType=sale&currency=EGP&city=Cairo&q=Garden&limit=1",
        "buyer",
      ).expect(200);
      assert.equal(response.body.data.length, 1);
      assert.deepEqual(response.body.meta, { page: 1, limit: 1, total: 1, pages: 1 });
      assert.equal(response.body.data[0].title, "Garden apartment");
      const literal = await api("get", "/listings?q=.*", "buyer").expect(200);
      assert.deepEqual(literal.body.data, []);
      await api("get", "/listings?limit=51", "buyer").expect(400);
      await api("get", "/listings?country=ZZ", "buyer").expect(400);
    });

    it("deduplicates customer inquiry retries and rejects agency self-inquiries and identity injection", async () => {
      const owner = await agency();
      const item = await published(owner._id);
      const first = await inquiry(item);
      const retry = await api("post", `/listings/${item._id}/inquiries`, "buyer")
        .send({ message: "A retry with another message" })
        .expect(200);
      assert.equal(record(retry.body, "inquiry")._id, first._id);
      await api("post", `/listings/${item._id}/inquiries`)
        .send({ message: "Self inquiry" })
        .expect(403);
      await api("post", `/listings/${item._id}/inquiries`, "otherBuyer")
        .send({ message: "Identity injection", customer: users.buyer.id })
        .expect(400);
      const own = await api("get", "/inquiries", "buyer").expect(200);
      assert.equal(own.body.data.length, 1);
    });

    it("deduplicates simultaneous first inquiry submissions atomically", async () => {
      const owner = await agency();
      const item = await published(owner._id);
      const responses = await Promise.all([
        api("post", `/listings/${item._id}/inquiries`, "buyer").send({
          message: "Please arrange a viewing",
        }),
        api("post", `/listings/${item._id}/inquiries`, "buyer").send({
          message: "Please arrange a viewing",
        }),
      ]);
      assert.deepEqual(responses.map((response) => response.status).sort(), [200, 201]);
      assert.equal(
        record(responses[0].body, "inquiry")._id,
        record(responses[1].body, "inquiry")._id,
      );
    });

    it("keeps customer inquiries private and returns 404 for cross-tenant lead edits", async () => {
      const first = await agency();
      const second = await agency("ownerB");
      const item = await published(first._id);
      const lead = await inquiry(item);
      const unrelated = await api("get", "/inquiries", "otherBuyer").expect(200);
      assert.deepEqual(unrelated.body.data, []);
      const otherInbox = await api("get", `/agencies/${second._id}/inquiries`, "ownerB").expect(
        200,
      );
      assert.deepEqual(otherInbox.body.data, []);
      await api("get", `/agencies/${first._id}/inquiries`, "ownerB").expect(403);
      await api("patch", `/agencies/${second._id}/inquiries/${lead._id}`, "ownerB")
        .send({ version: lead.version, status: "contacted" })
        .expect(404);
      const inbox = await api("get", `/agencies/${first._id}/inquiries`).expect(200);
      assert.equal(inbox.body.data.length, 1);
      assert.ok(JSON.stringify(inbox.body.data).includes(users.buyer.email));
      assert.ok(!JSON.stringify(unrelated.body).includes(users.buyer.email));
    });

    it("assigns leads only to current agency members and checks optimistic versions and status history", async () => {
      const owner = await agency();
      await api("put", `/agencies/${owner._id}/members`)
        .send({ email: users.agentA.email, role: "agent" })
        .expect(200);
      const item = await published(owner._id);
      let lead = await inquiry(item);
      await api("patch", `/agencies/${owner._id}/inquiries/${lead._id}`)
        .send({ version: lead.version, assignee: users.ownerB.id })
        .expect(400);
      const changed = await api("patch", `/agencies/${owner._id}/inquiries/${lead._id}`)
        .send({
          version: lead.version,
          assignee: users.agentA.id,
          status: "contacted",
          note: "Customer called",
          followUpAt: "2030-01-05T10:00:00.000Z",
        })
        .expect(200);
      lead = record(changed.body, "inquiry");
      assert.equal(lead.status, "contacted");
      assert.ok(lead.history.some((event) => event.note === "Customer called"));
      await api("patch", `/agencies/${owner._id}/inquiries/${lead._id}`)
        .send({ version: lead.version - 1, note: "Stale note" })
        .expect(409);
      await api("delete", `/agencies/${owner._id}/members/${users.agentA.id}`).expect(204);
      const inbox = await api("get", `/agencies/${owner._id}/inquiries`).expect(200);
      lead = inbox.body.data.find((row) => row._id === lead._id);
      assert.equal(lead.assignee, null);
      await api("patch", `/agencies/${owner._id}/inquiries/${lead._id}`)
        .send({ version: lead.version, assignee: users.agentA.id })
        .expect(400);
    });

    it("requires valid viewing timestamps and enforces inquiry terminal outcomes", async () => {
      const owner = await agency();
      const item = await published(owner._id);
      let lead = await inquiry(item);
      await api("patch", `/agencies/${owner._id}/inquiries/${lead._id}`)
        .send({ version: lead.version, status: "won" })
        .expect(409);
      let changed = await api("patch", `/agencies/${owner._id}/inquiries/${lead._id}`)
        .send({ version: lead.version, status: "contacted" })
        .expect(200);
      lead = record(changed.body, "inquiry");
      await api("patch", `/agencies/${owner._id}/inquiries/${lead._id}`)
        .send({ version: lead.version, status: "viewing" })
        .expect(400);
      await api("patch", `/agencies/${owner._id}/inquiries/${lead._id}`)
        .send({ version: lead.version, status: "viewing", viewingAt: "not-a-date" })
        .expect(400);
      changed = await api("patch", `/agencies/${owner._id}/inquiries/${lead._id}`)
        .send({ version: lead.version, status: "viewing", viewingAt: "2030-01-05T10:00:00.000Z" })
        .expect(200);
      lead = record(changed.body, "inquiry");
      changed = await api("patch", `/agencies/${owner._id}/inquiries/${lead._id}`)
        .send({
          version: lead.version,
          status: "won",
          note: "Agency reports successful outcome; no settlement recorded.",
        })
        .expect(200);
      lead = record(changed.body, "inquiry");
      await api("patch", `/agencies/${owner._id}/inquiries/${lead._id}`)
        .send({ version: lead.version, status: "contacted" })
        .expect(409);
    });

    it("blocks new inquiries and lead mutations after agency suspension", async () => {
      const owner = await agency();
      const item = await published(owner._id);
      const lead = await inquiry(item);
      await api("patch", `/agencies/${owner._id}`, "admin")
        .send({ status: "suspended" })
        .expect(200);
      await api("post", `/listings/${item._id}/inquiries`, "otherBuyer")
        .send({ message: "Hidden listing inquiry" })
        .expect(404);
      await api("patch", `/agencies/${owner._id}/inquiries/${lead._id}`)
        .send({ version: lead.version, status: "contacted" })
        .expect(403);
    });

    it("creates only one owned agency when registration requests race", async () => {
      const responses = await Promise.all([
        api("post", "/agencies").send({ name: "First attempt", country: "EG" }),
        api("post", "/agencies").send({ name: "Second attempt", country: "EG" }),
      ]);
      assert.deepEqual(responses.map((response) => response.status).sort(), [201, 409]);
      const memberships = await api("get", "/agencies").expect(200);
      assert.equal(memberships.body.data.length, 1);
      assert.equal(memberships.body.data[0].role, "owner");
    });

    it("respects membership revocation when publication and owner removal race", async () => {
      const owner = await agency();
      await api("put", `/agencies/${owner._id}/members`)
        .send({ email: users.agentA.email, role: "agent" })
        .expect(200);
      let item = await listing(owner._id, "agentA");
      item = await image(owner._id, item, "agentA");
      const [publish, remove] = await Promise.all([
        api("patch", `/agencies/${owner._id}/listings/${item._id}`, "agentA").send({
          version: item.version,
          status: "published",
          marketingAuthorized: true,
        }),
        api("delete", `/agencies/${owner._id}/members/${users.agentA.id}`),
      ]);
      assert.equal(remove.status, 204);
      assert.ok(
        [200, 403].includes(publish.status),
        `unexpected publication status ${publish.status}`,
      );
      // A publication committed before revocation may remain; every subsequent staff operation is forbidden.
      await api("patch", `/agencies/${owner._id}/listings/${item._id}`, "agentA")
        .send({ version: item.version + 1, title: "After revocation" })
        .expect(403);
      await api("get", `/agencies/${owner._id}/inquiries`, "agentA").expect(403);
      const own = await api("get", `/agencies/${owner._id}/listings`).expect(200);
      assert.notEqual(own.body.data[0].title, "After revocation");
    });

    it("hides inventory and prevents subsequent edits when suspension and publication race", async () => {
      const owner = await agency();
      let item = await listing(owner._id);
      item = await image(owner._id, item);
      const [publish, suspend] = await Promise.all([
        api("patch", `/agencies/${owner._id}/listings/${item._id}`).send({
          version: item.version,
          status: "published",
          marketingAuthorized: true,
        }),
        api("patch", `/agencies/${owner._id}`, "admin").send({ status: "suspended" }),
      ]);
      assert.equal(suspend.status, 200);
      assert.ok([200, 403].includes(publish.status));
      await api("get", `/listings/${item._id}`, "buyer").expect(404);
      await api("patch", `/agencies/${owner._id}/listings/${item._id}`)
        .send({ version: item.version + 1, title: "After suspension" })
        .expect(403);
    });

    it("rejects calendar-invalid viewing appointments instead of silently moving them into another month", async () => {
      const owner = await agency();
      const item = await published(owner._id);
      let lead = await inquiry(item);
      const contacted = await api("patch", `/agencies/${owner._id}/inquiries/${lead._id}`)
        .send({ version: lead.version, status: "contacted" })
        .expect(200);
      lead = record(contacted.body, "inquiry");
      await api("patch", `/agencies/${owner._id}/inquiries/${lead._id}`)
        .send({ version: lead.version, status: "viewing", viewingAt: "2030-02-31T10:00:00.000Z" })
        .expect(400);
    });

    it("limits photos to ten and removes files from stale or rejected image uploads", async () => {
      const owner = await agency();
      const original = await listing(owner._id);
      let item = await image(owner._id, original);
      const names = async () => (await fs.readdir(path.join(uploads, "marketplace"))).sort();
      let files = await names();
      await api("post", `/agencies/${owner._id}/listings/${item._id}/images`)
        .field("version", String(original.version))
        .attach("image", png, { filename: "stale.png", contentType: "image/png" })
        .expect(409);
      assert.deepEqual(await names(), files);
      for (let count = 1; count < 10; count += 1) item = await image(owner._id, item);
      assert.equal(item.images.length, 10);
      files = await names();
      await api("post", `/agencies/${owner._id}/listings/${item._id}/images`)
        .field("version", String(item.version))
        .attach("image", png, { filename: "eleventh.png", contentType: "image/png" })
        .expect(409);
      assert.deepEqual(await names(), files);
      const own = await api("get", `/agencies/${owner._id}/listings/${item._id}`).expect(200);
      assert.equal(record(own.body, "listing").images.length, 10);
      assert.equal(record(own.body, "listing").version, item.version);
    });

    it("allows only one concurrent inquiry edit for the same optimistic version", async () => {
      const owner = await agency();
      const item = await published(owner._id);
      const lead = await inquiry(item);
      const responses = await Promise.all([
        api("patch", `/agencies/${owner._id}/inquiries/${lead._id}`).send({
          version: lead.version,
          status: "contacted",
          note: "First contact",
        }),
        api("patch", `/agencies/${owner._id}/inquiries/${lead._id}`).send({
          version: lead.version,
          status: "contacted",
          note: "Second contact",
        }),
      ]);
      assert.deepEqual(responses.map((response) => response.status).sort(), [200, 409]);
      const winner = record(responses.find((response) => response.status === 200).body, "inquiry");
      assert.equal(winner.version, lead.version + 1);
      assert.equal(
        winner.history.filter((event) => ["First contact", "Second contact"].includes(event.note))
          .length,
        1,
      );
    });

    it("never exposes staff notes, assignments, password hashes or private contacts through customer and public views", async () => {
      const owner = await agency();
      await api("put", `/agencies/${owner._id}/members`)
        .send({ email: users.agentA.email, role: "agent" })
        .expect(200);
      const item = await published(owner._id);
      const lead = await inquiry(item);
      await api("patch", `/agencies/${owner._id}/inquiries/${lead._id}`)
        .send({
          version: lead.version,
          status: "contacted",
          assignee: users.agentA.id,
          note: "Private staff negotiation note",
          followUpAt: "2030-01-05T10:00:00.000Z",
        })
        .expect(200);
      const customer = await api("get", "/inquiries", "buyer").expect(200);
      assert.equal(customer.body.data[0].history, undefined);
      assert.equal(customer.body.data[0].assignee, undefined);
      assert.equal(customer.body.data[0].followUpAt, undefined);
      assert.ok(!JSON.stringify(customer.body).includes("Private staff negotiation note"));
      const retry = await api("post", `/listings/${item._id}/inquiries`, "buyer")
        .send({ message: "Retry inquiry" })
        .expect(200);
      assert.equal(record(retry.body, "inquiry").history, undefined);
      assert.equal(record(retry.body, "inquiry").assignee, undefined);
      const publicDetail = await api("get", `/listings/${item._id}`, "otherBuyer").expect(200);
      const publicJson = JSON.stringify(publicDetail.body);
      for (const secret of [
        users.ownerA.email,
        users.agentA.email,
        users.buyer.email,
        "unused-test-hash",
        "Private staff negotiation note",
      ])
        assert.ok(!publicJson.includes(secret));
      const inbox = await api("get", `/agencies/${owner._id}/inquiries`).expect(200);
      assert.ok(JSON.stringify(inbox.body).includes(users.buyer.email));
      assert.ok(!JSON.stringify(inbox.body).includes("unused-test-hash"));
    });

    it("rejects client tenant, role, lifecycle and contact identity injection on writes", async () => {
      const owner = await agency();
      const maliciousAgency = await api("post", "/agencies", "ownerB")
        .send({ name: "Injected owner", country: "EG", owner: users.admin.id, status: "active" })
        .expect(400);
      assert.equal(typeof maliciousAgency.body.message, "string");
      assert.equal(maliciousAgency.body.requestId, maliciousAgency.headers["x-request-id"]);
      for (const extra of [
        { agency: new mongoose.Types.ObjectId().toString() },
        { status: "published", marketingAuthorized: true },
        { images: ["https://untrusted.example/picture.png"] },
        { $set: { status: "published" } },
        { version: 100 },
      ])
        await api("post", `/agencies/${owner._id}/listings`)
          .send({ ...validListing(), ...extra })
          .expect(400);
      const empty = await api("get", `/agencies/${owner._id}/listings`).expect(200);
      assert.equal(empty.body.meta.total, 0);
      const item = await published(owner._id);
      for (const extra of [
        { agency: owner._id },
        { customer: users.ownerB.id },
        { email: "injected@example.com" },
        { status: "won" },
      ]) {
        await api("post", `/listings/${item._id}/inquiries`, "buyer")
          .send({ message: "Normal inquiry text", ...extra })
          .expect(400);
      }
      const own = await api("get", "/inquiries", "buyer").expect(200);
      assert.equal(own.body.meta.total, 0);
    });

    it("removes draft photos with a new version while retaining the physical asset for retention", async () => {
      const owner = await agency();
      let item = await listing(owner._id);
      item = await image(owner._id, item);
      const previousVersion = item.version;
      const imagePath = item.images[0];
      const relative = imagePath.replace(/^uploads\/marketplace\//, "");
      const stored = path.join(uploads, "marketplace", relative);
      const before = await fs.readFile(stored);
      assert.deepEqual(before, png);
      const removed = await api("delete", `/agencies/${owner._id}/listings/${item._id}/images/0`)
        .send({ version: item.version })
        .expect(200);
      item = record(removed.body, "listing");
      assert.deepEqual(item.images, []);
      assert.equal(item.version, previousVersion + 1);
      assert.deepEqual(await fs.readFile(stored), png);
      const own = await api("get", `/agencies/${owner._id}/listings/${item._id}`).expect(200);
      assert.deepEqual(record(own.body, "listing").images, []);
    });

    it("scopes photo removal to the owning agency and checks version and index before mutation", async () => {
      const first = await agency();
      const second = await agency("ownerB");
      let item = await listing(first._id);
      item = await image(first._id, item);
      const stale = item.version;
      item = await image(first._id, item);
      await api("delete", `/agencies/${second._id}/listings/${item._id}/images/0`, "ownerB")
        .send({ version: item.version })
        .expect(404);
      await api("delete", `/agencies/${first._id}/listings/${item._id}/images/0`)
        .send({ version: stale })
        .expect(409);
      for (const index of ["-1", "1.5", "10", "abc"]) {
        await api("delete", `/agencies/${first._id}/listings/${item._id}/images/${index}`)
          .send({ version: item.version })
          .expect(400);
      }
      await api("delete", `/agencies/${first._id}/listings/${item._id}/images/0`)
        .send({})
        .expect(400);
      await api("delete", `/agencies/${first._id}/listings/${item._id}/images/0`)
        .send({ version: item.version, agency: second._id })
        .expect(400);
      const own = await api("get", `/agencies/${first._id}/listings/${item._id}`).expect(200);
      assert.equal(record(own.body, "listing").images.length, 2);
      assert.equal(record(own.body, "listing").version, item.version);
    });

    it("requires withdrawal before removing a published listing sole photo and forbids closed listing changes", async () => {
      const owner = await agency();
      let item = await published(owner._id);
      await api("delete", `/agencies/${owner._id}/listings/${item._id}/images/0`)
        .send({ version: item.version })
        .expect(409);
      const withdrawn = await api("patch", `/agencies/${owner._id}/listings/${item._id}`)
        .send({ version: item.version, status: "withdrawn" })
        .expect(200);
      item = record(withdrawn.body, "listing");
      const removed = await api("delete", `/agencies/${owner._id}/listings/${item._id}/images/0`)
        .send({ version: item.version })
        .expect(200);
      assert.equal(record(removed.body, "listing").images.length, 0);
      let closed = await published(owner._id, "ownerA", { reference: "CLOSED-PHOTO" });
      const response = await api("patch", `/agencies/${owner._id}/listings/${closed._id}`)
        .send({ version: closed.version, status: "closed" })
        .expect(200);
      closed = record(response.body, "listing");
      await api("delete", `/agencies/${owner._id}/listings/${closed._id}/images/0`)
        .send({ version: closed.version })
        .expect(409);
    });

    it("records metadata-only audit events without customer contact data or private message contents", async () => {
      const owner = await agency();
      const item = await published(owner._id);
      const lead = await inquiry(item, "buyer", "Customer private inquiry content");
      await api("patch", `/agencies/${owner._id}/inquiries/${lead._id}`)
        .send({
          version: lead.version,
          status: "contacted",
          note: "Private staff audit exclusion note",
        })
        .expect(200);
      const AuditEvent = require("../models/marketplace/AuditEvent");
      const events = await AuditEvent.find({ agency: owner._id }).lean();
      const actions = new Set(events.map((event) => event.action));
      for (const action of [
        "agency.registered",
        "agency.reviewed",
        "listing.created",
        "listing.image_added",
        "listing.updated",
        "inquiry.created",
        "inquiry.updated",
      ])
        assert.ok(actions.has(action), `missing audit action ${action}`);
      const allowed = new Set([
        "_id",
        "agency",
        "actor",
        "action",
        "resource",
        "version",
        "status",
        "createdAt",
        "__v",
      ]);
      for (const event of events) {
        assert.ok(Object.keys(event).every((key) => allowed.has(key)));
        assert.ok(event.actor && event.createdAt);
      }
      const serialized = JSON.stringify(events);
      for (const forbidden of [
        users.buyer.email,
        users.ownerA.email,
        users.buyer.name,
        item.address,
        "Customer private inquiry content",
        "Private staff audit exclusion note",
        "unused-test-hash",
        tokens.buyer,
      ])
        assert.ok(!serialized.includes(forbidden));
    });

    it("rolls back the business write when its audit insert fails in the same transaction", async () => {
      const owner = await agency();
      const AuditEvent = require("../models/marketplace/AuditEvent");
      const Listing = require("../models/marketplace/Listing");
      const count = await AuditEvent.countDocuments({ agency: owner._id });
      const collection = AuditEvent.collection.name;
      // A real database validation failure exercises transaction rollback without mocking application code.
      await mongoose.connection.db.command({
        collMod: collection,
        validator: {
          $jsonSchema: { properties: { action: { enum: ["blocked-by-test-validator"] } } },
        },
        validationLevel: "strict",
      });
      try {
        await api("post", `/agencies/${owner._id}/listings`).send(validListing()).expect(500);
        assert.equal(await Listing.countDocuments({ agency: owner._id }), 0);
        assert.equal(await AuditEvent.countDocuments({ agency: owner._id }), count);
      } finally {
        await mongoose.connection.db.command({ collMod: collection, validator: {} });
      }
    });

    it("requires verified email for production agency, listing and inquiry writes", async () => {
      const previousNode = process.env.NODE_ENV;
      const previousCountries = process.env.MARKETPLACE_COUNTRIES;
      process.env.NODE_ENV = "production";
      process.env.MARKETPLACE_COUNTRIES = "EG";
      try {
        await api("post", "/agencies")
          .send({ name: "Unverified agency", country: "EG" })
          .expect(403);
        await User.updateMany(
          { _id: { $in: [users.ownerA._id, users.admin._id] } },
          { $set: { emailVerifiedAt: new Date() } },
        );
        const owner = await agency();
        const draft = await listing(owner._id);
        await User.updateOne({ _id: users.ownerA._id }, { $unset: { emailVerifiedAt: 1 } });
        await api("post", `/agencies/${owner._id}/listings`)
          .send(validListing({ reference: "UNVERIFIED-WRITE" }))
          .expect(403);
        await api("patch", `/agencies/${owner._id}/listings/${draft._id}`)
          .send({ version: draft.version, title: "Unverified edit" })
          .expect(403);
        await User.updateOne({ _id: users.ownerA._id }, { $set: { emailVerifiedAt: new Date() } });
        const item = await published(owner._id, "ownerA", { reference: "VERIFIED-PUBLISHED" });
        await api("post", `/listings/${item._id}/inquiries`, "buyer")
          .send({ message: "Unverified customer inquiry" })
          .expect(403);
        await User.updateOne({ _id: users.buyer._id }, { $set: { emailVerifiedAt: new Date() } });
        await inquiry(item);
      } finally {
        process.env.NODE_ENV = previousNode;
        if (previousCountries === undefined) delete process.env.MARKETPLACE_COUNTRIES;
        else process.env.MARKETPLACE_COUNTRIES = previousCountries;
      }
    });

    it("publishes and shows only explicitly enabled countries in production", async () => {
      const egypt = await agency();
      const germany = await agency("ownerB", true, { country: "DE" });
      const shown = await published(egypt._id);
      const hidden = await published(germany._id, "ownerB", {
        country: "DE",
        city: "Berlin",
        currency: "EUR",
      });
      let disabledDraft = await listing(germany._id, "ownerB", {
        reference: "BERLIN-DRAFT",
        country: "DE",
        city: "Berlin",
        currency: "EUR",
      });
      disabledDraft = await image(germany._id, disabledDraft, "ownerB");
      await User.updateMany({}, { $set: { emailVerifiedAt: new Date() } });
      const previousNode = process.env.NODE_ENV;
      const previousCountries = process.env.MARKETPLACE_COUNTRIES;
      process.env.NODE_ENV = "production";
      process.env.MARKETPLACE_COUNTRIES = "EG";
      try {
        const browse = await api("get", "/listings", "buyer").expect(200);
        assert.deepEqual(
          browse.body.data.map((item) => item._id),
          [shown._id],
        );
        const excluded = await api("get", "/listings?country=DE", "buyer").expect(200);
        assert.deepEqual(excluded.body.data, []);
        await api("get", `/listings/${hidden._id}`, "buyer").expect(404);
        await api("post", `/listings/${hidden._id}/inquiries`, "buyer")
          .send({ message: "Inquiry on disabled country listing" })
          .expect(404);
        await api("patch", `/agencies/${germany._id}/listings/${disabledDraft._id}`, "ownerB")
          .send({ version: disabledDraft.version, status: "published", marketingAuthorized: true })
          .expect(403);
      } finally {
        process.env.NODE_ENV = previousNode;
        if (previousCountries === undefined) delete process.env.MARKETPLACE_COUNTRIES;
        else process.env.MARKETPLACE_COUNTRIES = previousCountries;
      }
    });

    it("keeps live inquiries editable beyond two hundred historical events without losing activity", async () => {
      const owner = await agency();
      const item = await published(owner._id);
      const lead = await inquiry(item);
      const Inquiry = require("../models/marketplace/Inquiry");
      const old = Array.from({ length: 200 }, (_, index) => ({
        actor: users.ownerA._id,
        at: new Date(Date.UTC(2029, 0, 1, 0, index)),
        status: "new",
        note: `Historical entry ${index}`,
      }));
      await Inquiry.updateOne({ _id: lead._id }, { $set: { history: old } });
      const changed = await api("patch", `/agencies/${owner._id}/inquiries/${lead._id}`)
        .send({ version: lead.version, status: "contacted", note: "Latest after two hundred" })
        .expect(200);
      assert.equal(record(changed.body, "inquiry").status, "contacted");
      assert.equal(record(changed.body, "inquiry").version, lead.version + 1);
      assert.ok(record(changed.body, "inquiry").history.length <= 20);
      const notes = [];
      for (let page = 1; page <= 5; page += 1) {
        const history = await api(
          "get",
          `/agencies/${owner._id}/inquiries/${lead._id}/history?page=${page}&limit=50`,
        ).expect(200);
        assert.equal(history.body.meta.total, 201);
        assert.equal(history.body.meta.pages, 5);
        notes.push(...history.body.data.map((event) => event.note));
      }
      assert.equal(notes.length, 201);
      assert.equal(new Set(notes).size, 201);
      assert.ok(notes.includes("Latest after two hundred"));
      for (let index = 0; index < 200; index += 1)
        assert.ok(notes.includes(`Historical entry ${index}`));
    });

    it("keeps paginated inquiry history tenant-private and checks current membership after revocation", async () => {
      const first = await agency();
      const second = await agency("ownerB");
      await api("put", `/agencies/${first._id}/members`)
        .send({ email: users.agentA.email, role: "agent" })
        .expect(200);
      const item = await published(first._id);
      const lead = await inquiry(item);
      await api("patch", `/agencies/${first._id}/inquiries/${lead._id}`)
        .send({ version: lead.version, status: "contacted", note: "Agency private activity" })
        .expect(200);
      const history = await api(
        "get",
        `/agencies/${first._id}/inquiries/${lead._id}/history?limit=1`,
        "agentA",
      ).expect(200);
      assert.equal(history.body.meta.limit, 1);
      assert.equal(history.body.data.length, 1);
      assert.equal(history.body.data[0].note, "Agency private activity");
      await api("get", `/agencies/${second._id}/inquiries/${lead._id}/history`, "ownerB").expect(
        404,
      );
      await api("get", `/agencies/${first._id}/inquiries/${lead._id}/history`, "ownerB").expect(
        403,
      );
      await api("get", `/agencies/${first._id}/inquiries/${lead._id}/history`, "buyer").expect(403);
      await api("get", `/agencies/${first._id}/inquiries/${lead._id}/history?limit=51`).expect(400);
      await api("delete", `/agencies/${first._id}/members/${users.agentA.id}`).expect(204);
      await api("get", `/agencies/${first._id}/inquiries/${lead._id}/history`, "agentA").expect(
        403,
      );
    });

    it("rolls inquiry edits and full activity back together when the atomic audit insert fails", async () => {
      const owner = await agency();
      const item = await published(owner._id);
      const lead = await inquiry(item);
      const AuditEvent = require("../models/marketplace/AuditEvent");
      const Inquiry = require("../models/marketplace/Inquiry");
      const Activity = require("../models/marketplace/InquiryActivity");
      const before = await Inquiry.findById(lead._id).lean();
      const activityCount = await Activity.countDocuments({ inquiry: lead._id });
      const auditCount = await AuditEvent.countDocuments({ agency: owner._id });
      await mongoose.connection.db.command({
        collMod: AuditEvent.collection.name,
        validator: {
          $jsonSchema: { properties: { action: { enum: ["blocked-by-test-validator"] } } },
        },
        validationLevel: "strict",
      });
      try {
        await api("patch", `/agencies/${owner._id}/inquiries/${lead._id}`)
          .send({ version: lead.version, status: "contacted", note: "Must roll back with audit" })
          .expect(500);
        const after = await Inquiry.findById(lead._id).lean();
        assert.equal(after.status, before.status);
        assert.equal(after.version, before.version);
        assert.deepEqual(after.history, before.history);
        assert.equal(await Activity.countDocuments({ inquiry: lead._id }), activityCount);
        assert.equal(await AuditEvent.countDocuments({ agency: owner._id }), auditCount);
      } finally {
        await mongoose.connection.db.command({
          collMod: AuditEvent.collection.name,
          validator: {},
        });
      }
    });
  },
);
