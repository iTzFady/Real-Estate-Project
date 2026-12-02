const { before, after, beforeEach, test } = require("node:test");
const assert = require("node:assert/strict");
const mongoose = require("mongoose");
const request = require("supertest");
const jwt = require("jsonwebtoken");
const bcrypt = require("bcrypt");
const { MongoMemoryReplSet } = require("mongodb-memory-server");
let mongo, app, user, token, sent;
const originalFetch = global.fetch;
before(async () => {
  process.env.NODE_ENV = "test";
  process.env.JWT_SECRET = "account-tests-secret-more-than-thirty-two-characters";
  process.env.RESEND_API_KEY = "test-local-fake-provider";
  process.env.EMAIL_FROM = "Real Estate <security@example.com>";
  process.env.ACCOUNT_WEB_URL = "https://app.example.com";
  process.env.AUTH_RATE_LIMIT_MAX = "1000";
  mongo = await MongoMemoryReplSet.create({ replSet: { count: 1 } });
  await mongoose.connect(mongo.getUri());
  app = require("../app");
  global.fetch = async (url, options) => {
    assert.equal(url, "https://api.resend.com/emails");
    sent.push(JSON.parse(options.body));
    return { ok: true, status: 200, json: async () => ({ id: "fake-delivery" }) };
  };
});
after(async () => {
  global.fetch = originalFetch;
  await mongoose.disconnect();
  if (mongo) await mongo.stop();
});
beforeEach(async () => {
  for (const Model of Object.values(mongoose.models)) await Model.deleteMany({});
  sent = [];
  user = await require("../models/User").create({
    name: "Buyer",
    email: "buyer@example.com",
    password: await bcrypt.hash("old-password", 4),
  });
  token = jwt.sign({ id: String(user._id) }, process.env.JWT_SECRET, { expiresIn: "1h" });
});
const post = (path, body) => request(app).post(`/api/users/${path}`).send(body);
async function deliveredToken() {
  await require("../services/account").drainMail();
  const match = sent[0].text.match(/https:\/\/\S+/);
  return new URL(match[0]).hash.slice(1).split("token=")[1];
}
test("reset requests do not disclose registered accounts or return bearer secrets", async () => {
  const known = await post("forgot-password", { email: user.email }).expect(202);
  const unknown = await post("forgot-password", { email: "unknown@example.com" }).expect(202);
  assert.deepEqual(known.body, unknown.body);
  await require("../services/account").drainMail();
  assert.equal(sent.length, 1);
  assert.doesNotMatch(JSON.stringify(known.body), /token/);
});
test("password reset is single-use, expires and revokes existing sign-ins", async () => {
  await post("forgot-password", { email: user.email }).expect(202);
  const secret = await deliveredToken();
  assert.match(secret, /^[a-f0-9]{64}$/);
  const stored = await mongoose.connection.collection("accounttokens").findOne({});
  assert.notEqual(stored._id, secret);
  await post("reset-password", { token: secret, password: "new-password-123" }).expect(200);
  await post("reset-password", { token: secret, password: "stolen-password" }).expect(400);
  await request(app).get("/api/users/profile").set("Authorization", `Bearer ${token}`).expect(401);
  await post("login", { email: user.email, password: "old-password" }).expect(401);
  await post("login", { email: user.email, password: "new-password-123" }).expect(200);
});
test("email verification tokens cannot reset passwords and are single-use", async () => {
  await request(app)
    .post("/api/users/request-verification")
    .set("Authorization", `Bearer ${token}`)
    .send({})
    .expect(202);
  const secret = await deliveredToken();
  await post("reset-password", { token: secret, password: "new-password-123" }).expect(400);
  await post("verify-email", { token: secret }).expect(200);
  await post("verify-email", { token: secret }).expect(400);
  const res = await request(app)
    .get("/api/users/profile")
    .set("Authorization", `Bearer ${token}`)
    .expect(200);
  assert.equal(res.body.emailVerified, true);
});
test("expired reset tokens fail even before TTL cleanup", async () => {
  await post("forgot-password", { email: user.email }).expect(202);
  const secret = await deliveredToken();
  await mongoose.connection
    .collection("accounttokens")
    .updateMany({}, { $set: { expiresAt: new Date(0) } });
  await post("reset-password", { token: secret, password: "new-password-123" }).expect(400);
});
test("simultaneous token redemption changes password exactly once", async () => {
  await post("forgot-password", { email: user.email }).expect(202);
  const secret = await deliveredToken();
  const results = await Promise.all(
    ["first-password", "second-password"].map((password) =>
      post("reset-password", { token: secret, password }),
    ),
  );
  assert.deepEqual(results.map((r) => r.status).sort(), [200, 400]);
});

test("showcase-only mode never delivers pending account mail from ordinary app mode", async (t) => {
  await post("forgot-password", { email: user.email }).expect(202);
  const previous = process.env.SHOWCASE_ONLY;
  t.after(() => {
    if (previous === undefined) delete process.env.SHOWCASE_ONLY;
    else process.env.SHOWCASE_ONLY = previous;
  });
  process.env.SHOWCASE_ONLY = "true";
  await require("../services/account").drainMail();
  assert.equal(sent.length, 0);
  assert.equal(
    await mongoose.connection.collection("accountmails").countDocuments({ state: "pending" }),
    1,
  );
});
