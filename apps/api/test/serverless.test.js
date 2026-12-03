const { test } = require("node:test");
const assert = require("node:assert/strict");
const { createHandler } = require("../serverless");
const { validateStartup } = require("../lib/config");
test("malformed web origins identify CLIENT_URL without echoing its value", () => {
  assert.throws(
    () => require("../lib/config").config({ CLIENT_URL: "private-invalid-value" }),
    (error) => {
      assert.match(error.message, /CLIENT_URL/);
      assert.doesNotMatch(error.message, /private-invalid-value/);
      return true;
    },
  );
});
test("concurrent serverless requests share initialization and reuse the ready application", async () => {
  let starts = 0,
    calls = 0;
  const handler = createHandler(async () => {
    starts++;
    await new Promise((resolve) => setTimeout(resolve, 5));
    return () => {
      calls++;
    };
  });
  await Promise.all([handler({}, {}), handler({}, {}), handler({}, {})]);
  await handler({}, {});
  assert.equal(starts, 1);
  assert.equal(calls, 4);
});
test("failed initialization returns a safe 503 and can recover on the next request", async () => {
  let attempts = 0,
    calls = 0,
    body;
  const handler = createHandler(async () => {
    if (++attempts === 1) throw new Error("mongodb://private-credentials");
    return () => {
      calls++;
    };
  });
  const response = {
    setHeader() {},
    end(value) {
      body = value;
    },
  };
  await handler({}, response);
  assert.equal(response.statusCode, 503);
  assert.doesNotMatch(body, /private-credentials/);
  await handler({}, {});
  assert.equal(calls, 1);
});
test("Vercel fails closed without remote storage, guest isolation or maintenance authorization", () => {
  const env = {
    NODE_ENV: "production",
    VERCEL: "1",
    SHOWCASE_ENABLED: "true",
    SHOWCASE_ONLY: "true",
    CLIENT_URL: "https://app.example.com",
    MONGO_URL: "mongodb://example",
    JWT_SECRET: "x".repeat(48),
    CRON_SECRET: "y".repeat(48),
    MARKETPLACE_COUNTRIES: "EG,DE",
    UPLOAD_STORAGE: "cloudinary",
    CLOUDINARY_CLOUD_NAME: "test",
    CLOUDINARY_API_KEY: "1234",
    CLOUDINARY_API_SECRET: "secret",
  };
  assert.equal(validateStartup(env).production, true);
  for (const patch of [
    { UPLOAD_STORAGE: "local" },
    { SHOWCASE_ONLY: "false" },
    { CRON_SECRET: "" },
    { CLOUDINARY_API_SECRET: "" },
  ])
    assert.throws(() => validateStartup({ ...env, ...patch }));
});
test("startup diagnostics identify the failed stage without exposing database or provider credentials", async () => {
  const { startupStep } = require("../lib/startupStep");
  for (const stage of ["database", "storage", "modules"]) {
    await assert.rejects(
      startupStep(stage, () => {
        throw Object.assign(new Error("private-credential"), { code: "ENOTFOUND" });
      }),
      (error) => {
        assert.equal(error.startupStage, stage);
        assert.equal(error.startupCode, "ENOTFOUND");
        assert.doesNotMatch(JSON.stringify(error), /private-credential/);
        return true;
      },
    );
  }
  await assert.rejects(
    startupStep("configuration", () => validateStartup({ UPLOAD_STORAGE: "invalid" })),
    (error) => error.startupHint === "Invalid UPLOAD_STORAGE",
  );
});
