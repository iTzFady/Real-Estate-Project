const { test } = require("node:test");
const assert = require("node:assert/strict");
const request = require("supertest");
const mongoose = require("mongoose");
const { MongoMemoryReplSet } = require("mongodb-memory-server");
test("the actual Vercel entry initializes a cold database and serves isolated guest requests without a listener or local disk", async () => {
  const mongo = await MongoMemoryReplSet.create({ replSet: { count: 1 } });
  Object.assign(process.env, {
    NODE_ENV: "production",
    VERCEL: "1",
    MONGO_URL: mongo.getUri(),
    CLIENT_URL: "https://app.example.com",
    JWT_SECRET: "runtime-test-secret-".repeat(3),
    CRON_SECRET: "runtime-cron-secret-".repeat(3),
    SHOWCASE_ENABLED: "true",
    SHOWCASE_ONLY: "true",
    MARKETPLACE_COUNTRIES: "EG,DE",
    UPLOAD_STORAGE: "cloudinary",
    CLOUDINARY_CLOUD_NAME: "test",
    CLOUDINARY_API_KEY: "1234",
    CLOUDINARY_API_SECRET: "secret",
    APP_REVISION: "b".repeat(40),
  });
  const handler = require("../../../api");
  try {
    const health = await Promise.all([
      request(handler).get("/health"),
      request(handler).get("/health"),
    ]);
    assert.ok(
      health.every((res) => res.status === 200 && res.body.revision === process.env.APP_REVISION),
    );
    const session = await request(handler).post("/api/showcase/sessions").send({}).expect(201);
    assert.equal(session.body.roles.length, 5);
    const listings = await request(handler)
      .get("/api/marketplace/listings")
      .set("Authorization", `Bearer ${session.body.token}`)
      .expect(200);
    assert.equal(listings.body.data.length, 6);
    await request(handler)
      .delete("/api/showcase/session")
      .set("Authorization", `Bearer ${session.body.token}`)
      .expect(204);
    await request(handler).get("/internal/maintenance").expect(401);
    await request(handler)
      .get("/internal/maintenance")
      .set("Authorization", `Bearer ${process.env.CRON_SECRET}`)
      .expect(200);
  } finally {
    await mongoose.disconnect();
    await mongo.stop();
  }
});
