const { test } = require("node:test");
const assert = require("node:assert/strict");
const cloud = require("../lib/cloudinary");
const env = {
  CLOUDINARY_CLOUD_NAME: "my-cloud",
  CLOUDINARY_API_KEY: "123456",
  CLOUDINARY_API_SECRET: "private-secret",
};
test("remote images upload to a server-controlled ID with server-only authentication", async () => {
  let called;
  const result = await cloud.store(
    Buffer.from("image"),
    "image/png",
    "real-estate/showcase/abc/uuid",
    {
      env,
      fetch: async (url, options) => {
        called = { url, options };
        return Response.json({
          public_id: "real-estate/showcase/abc/uuid",
          secure_url:
            "https://res.cloudinary.com/my-cloud/image/upload/v1/real-estate/showcase/abc/uuid.png",
        });
      },
    },
  );
  assert.equal(called.url, "https://api.cloudinary.com/v1_1/my-cloud/image/upload");
  assert.equal(called.options.body.get("public_id"), "real-estate/showcase/abc/uuid");
  assert.equal(called.options.body.get("overwrite"), "false");
  assert.equal(called.options.body.get("file").type, "image/png");
  assert.equal(
    called.options.headers.Authorization,
    `Basic ${Buffer.from("123456:private-secret").toString("base64")}`,
  );
  assert.match(result, /^https:\/\/res.cloudinary.com\//);
});
test("provider errors and hostile image responses never become stored URLs or leak credentials", async () => {
  for (const response of [
    Response.json({ error: { message: "private-secret" } }, { status: 401 }),
    Response.json({ public_id: "other", secure_url: "https://evil.test/picture" }),
  ]) {
    await assert.rejects(
      cloud.store(Buffer.from("x"), "image/png", "real-estate/test", {
        env,
        fetch: async () => response,
      }),
      (error) => {
        assert.equal(error.status, 502);
        assert.doesNotMatch(error.message, /private-secret|evil/);
        return true;
      },
    );
  }
});
test("remote deletion accepts already-absent assets and retries provider failures", async () => {
  for (const result of ["ok", "not found"]) {
    await cloud.destroy("real-estate/test", {
      env,
      fetch: async (url, options) => {
        assert.match(url, /\/image\/destroy$/);
        assert.equal(options.body.get("public_id"), "real-estate/test");
        assert.equal(options.body.get("invalidate"), "true");
        return Response.json({ result });
      },
    });
  }
  await assert.rejects(
    cloud.destroy("real-estate/test", {
      env,
      fetch: async () => Response.json({}, { status: 503 }),
    }),
  );
});
