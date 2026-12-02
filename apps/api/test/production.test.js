const { before, after, test } = require("node:test");
const assert = require("node:assert/strict");
const mongoose = require("mongoose");
const request = require("supertest");
const bcrypt = require("bcrypt");
const { MongoMemoryReplSet } = require("mongodb-memory-server");
let mongo, app, token, siblingToken;
before(async () => {
  process.env.NODE_ENV = "test";
  process.env.JWT_SECRET = "production-tests-random-secret-over-32-characters";
  process.env.AUTH_RATE_LIMIT_MAX = "4";
  process.env.CLIENT_URL = "https://catalog.example.com";
  mongo = await MongoMemoryReplSet.create({ replSet: { count: 1 } });
  await mongoose.connect(mongo.getUri());
  app = require("../app");
  const User = require("../models/User");
  await User.create({
    name: "Tester",
    email: "release@example.com",
    password: await bcrypt.hash("test-password", 10),
  });
});
after(async () => {
  await mongoose.disconnect();
  if (mongo) await mongo.stop();
});
test("production headers and request IDs protect API and public upload responses", async () => {
  const res = await request(app).get("/health").expect(200);
  assert.equal(res.headers["x-content-type-options"], "nosniff");
  assert.equal(res.headers["x-frame-options"], "SAMEORIGIN");
  assert.match(res.headers["x-request-id"], /^[a-f0-9-]{36}$/);
});
test("CORS permits only configured browser origins and handles preflight", async () => {
  const good = await request(app)
    .options("/api/unit/list")
    .set("Origin", "https://catalog.example.com")
    .set("Access-Control-Request-Method", "GET")
    .expect(204);
  assert.equal(good.headers["access-control-allow-origin"], "https://catalog.example.com");
  const bad = await request(app).get("/health").set("Origin", "https://untrusted.example");
  assert.equal(bad.headers["access-control-allow-origin"], undefined);
});
test("login is throttled across application instances by a shared database counter", async () => {
  const first = await request(app)
    .post("/api/users/login")
    .send({ email: "release@example.com", password: "test-password" })
    .expect(200);
  token = first.body.token;
  const second = await request(app)
    .post("/api/users/login")
    .send({ email: "release@example.com", password: "test-password" })
    .expect(200);
  siblingToken = second.body.token;
  assert.notEqual(token, siblingToken, "Distinct sign-ins must have distinct revocable tokens");
  for (let i = 0; i < 2; i++)
    await request(app)
      .post("/api/users/login")
      .send({ email: "release@example.com", password: "wrong" })
      .expect(401);
  const secondApp = require("../app").createApp();
  const limited = await request(secondApp)
    .post("/api/users/login")
    .send({ email: "release@example.com", password: "wrong" })
    .expect(429);
  assert(Number(limited.headers["retry-after"]) > 0);
});
test("logout revokes the actual bearer token on the server", async () => {
  await request(app).get("/api/users/profile").set("Authorization", `Bearer ${token}`).expect(200);
  await request(app).post("/api/users/logout").set("Authorization", `Bearer ${token}`).expect(204);
  await request(app).get("/api/users/profile").set("Authorization", `Bearer ${token}`).expect(401);
  await request(app)
    .get("/api/users/profile")
    .set("Authorization", `Bearer ${siblingToken}`)
    .expect(200);
});
test("malformed JSON never reflects submitted credential text", async () => {
  const res = await request(app)
    .post("/api/users/register")
    .set("Content-Type", "application/json")
    .send('{"password":"private-test-value",broken')
    .expect(400);
  assert.doesNotMatch(JSON.stringify(res.body), /private-test-value/);
});
