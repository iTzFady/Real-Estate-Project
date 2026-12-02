const { test } = require("node:test");
const assert = require("node:assert/strict");
const { settings, deployBackend, deployWeb } = require("./deploy-application.cjs");
const sha = "a".repeat(40);
const env = {
  DEPLOY_SHA: sha,
  RENDER_SERVICE_ID: "srv-fixture123",
  RENDER_API_KEY: "fake-render-test-key",
  EXPO_PUBLIC_API_URL: "https://api.example.com",
  NETLIFY_SITE_ID: "00000000-1111-2222-3333-444444444444",
  NETLIFY_AUTH_TOKEN: "fake-netlify-test-key",
  APP_WEB_URL: "https://app.example.com",
};
const smokeSession = {
  token: "header.payload.signature",
  expiresAt: new Date(Date.now() + 7200000).toISOString(),
  roles: Array.from({ length: 5 }, (_, i) => ({
    id: String(i + 1).padStart(24, "0"),
    label: [
      "Buyer",
      "Egypt agency owner",
      "Germany agency owner",
      "Egypt agency agent",
      "Agency reviewer",
    ][i],
  })),
};
const smokeListings = {
  data: Array.from({ length: 6 }, (_, i) => ({
    _id: String(i + 10).padStart(24, "0"),
    title: "Fictional listing",
  })),
};
const probeAgencyId = "f".repeat(24),
  probeListingId = "e".repeat(24);
const storageResponses = () => [
  { token: "header.owner.signature" },
  { data: [{ agency: { _id: probeAgencyId, country: "EG" }, role: "owner" }] },
  {
    data: [
      {
        _id: probeListingId,
        version: 0,
        status: "published",
        images: ["assets/showcase/fixture.jpg"],
      },
    ],
  },
  {
    _id: probeListingId,
    version: 1,
    images: ["assets/showcase/fixture.jpg", "uploads/showcase/fixture/probe.png"],
  },
];
const response = (body, status = 200) => ({
  ok: status >= 200 && status < 300,
  status,
  json: async () => body,
});
const fake = (steps) => {
  const calls = [];
  return {
    calls,
    fetch: async (url, options = {}) => {
      calls.push({ url, options });
      assert(steps.length, "Unexpected HTTP call");
      const step = steps.shift();
      if (step instanceof Error) throw step;
      return response(
        step.body === undefined ? step : step.body,
        typeof step.status === "number" ? step.status : 200,
      );
    },
    sleep: async () => {},
  };
};
test("deployment config rejects untrusted paths, SHAs and missing secrets before any request", () => {
  assert.equal(settings(env).sha, sha);
  for (const patch of [
    { DEPLOY_SHA: "main;whoami" },
    { RENDER_SERVICE_ID: "srv-a/../../x" },
    { RENDER_API_KEY: "" },
    { NETLIFY_AUTH_TOKEN: "" },
    { NETLIFY_SITE_ID: "../../x" },
    { EXPO_PUBLIC_API_URL: "https://api.example.com/path" },
    { APP_WEB_URL: "http://localhost" },
  ])
    assert.throws(() => settings({ ...env, ...patch }));
});
test("backend deploy pins the verified SHA and waits for matching health revision", async () => {
  const runtime = fake([
    { id: "dep-fixture" },
    { status: "build_in_progress" },
    { status: "live" },
    { status: "ok", revision: sha },
    smokeSession,
    smokeListings,
    ...storageResponses(),
    { body: null, status: 204 },
  ]);
  const result = await deployBackend(settings(env), runtime);
  assert.equal(result.id, "dep-fixture");
  assert.deepEqual(JSON.parse(runtime.calls[0].options.body), {
    commitId: sha,
    clearCache: "do_not_clear",
  });
  assert.equal(runtime.calls[0].options.headers.Authorization, `Bearer ${env.RENDER_API_KEY}`);
  assert.equal(runtime.calls[3].url, "https://api.example.com/health");
  assert.equal(runtime.calls[3].options.headers?.Authorization, undefined);
});
test("backend failure and revision mismatch stop deployment without leaking provider body", async () => {
  const failed = fake([{ id: "dep-fixture" }, { status: "build_failed" }]);
  await assert.rejects(deployBackend(settings(env), failed), /build_failed/);
  const stale = fake([
    { id: "dep-fixture" },
    { status: "live" },
    { status: "ok", revision: "b".repeat(40) },
  ]);
  await assert.rejects(deployBackend(settings(env), { ...stale, healthAttempts: 1 }), /revision/);
  const rejected = fake([{ body: { message: env.RENDER_API_KEY }, status: 401 }]);
  await assert.rejects(
    deployBackend(settings(env), rejected),
    (error) => !error.message.includes(env.RENDER_API_KEY) && /401/.test(error.message),
  );
});
test("web deploy uploads zip to fixed Netlify API, promotes and verifies the exact release", async () => {
  const runtime = fake([
    { id: "web-fixture" },
    { state: "processing" },
    { state: "ready" },
    { id: "web-fixture" },
    { revision: sha, mode: "showcase" },
  ]);
  const zip = Buffer.from("PK-test-archive");
  const result = await deployWeb(settings(env), zip, runtime);
  assert.equal(result.id, "web-fixture");
  assert.match(
    runtime.calls[0].url,
    /^https:\/\/api\.netlify\.com\/api\/v1\/sites\/00000000-1111-2222-3333-444444444444\/deploys\?title=/,
  );
  assert.equal(runtime.calls[0].options.headers["Content-Type"], "application/zip");
  assert.equal(runtime.calls[0].options.body, zip);
  assert.match(runtime.calls.at(-2).url, /\/web-fixture\/restore$/);
  assert.equal(runtime.calls.at(-1).url, "https://app.example.com/release.json");
  assert.equal(runtime.calls.at(-1).options.headers.Authorization, undefined);
});
test("web failure, malformed returned IDs and stale content never report a deployed release", async () => {
  await assert.rejects(
    deployWeb(settings(env), Buffer.from("PK"), fake([{ id: "bad/../id" }])),
    /deploy ID/,
  );
  await assert.rejects(
    deployWeb(settings(env), Buffer.from("PK"), fake([{ id: "web-fixture" }, { state: "error" }])),
    /error/,
  );
  const stale = fake([
    { id: "web-fixture" },
    { state: "ready" },
    { id: "web-fixture" },
    { revision: "b".repeat(40) },
  ]);
  await assert.rejects(
    deployWeb(settings(env), Buffer.from("PK"), { ...stale, healthAttempts: 1 }),
    /revision/,
  );
});

test("post-deploy guest access check uses only scoped tokens and always deletes its temporary session", async () => {
  const token = "header.payload.signature";
  const session = {
    token,
    expiresAt: new Date(Date.now() + 7200000).toISOString(),
    roles: Array.from({ length: 5 }, (_, i) => ({
      id: String(i + 1).padStart(24, "0"),
      label: [
        "Buyer",
        "Egypt agency owner",
        "Germany agency owner",
        "Egypt agency agent",
        "Agency reviewer",
      ][i],
    })),
  };
  const listings = {
    data: Array.from({ length: 6 }, (_, i) => ({
      _id: String(i + 10).padStart(24, "0"),
      title: "Fictional listing",
    })),
  };
  const { smokeShowcase } = require("./deploy-application.cjs");
  const run = fake([session, listings, ...storageResponses(), { body: null, status: 204 }]);
  await smokeShowcase(settings(env), run);
  assert.equal(run.calls[0].url, "https://api.example.com/api/showcase/sessions");
  assert.equal(run.calls[0].options.headers.Authorization, undefined);
  assert.equal(run.calls[1].options.headers.Authorization, `Bearer ${token}`);
  assert.equal(run.calls[2].options.method, "POST");
  assert.equal(
    run.calls[5].url,
    `https://api.example.com/api/marketplace/agencies/${probeAgencyId}/listings/${probeListingId}/images`,
  );
  assert(run.calls[5].options.body instanceof FormData);
  assert.equal(run.calls[5].options.body.get("version"), "0");
  assert.equal(run.calls[5].options.headers.Authorization, "Bearer header.owner.signature");
  assert.equal(run.calls.at(-1).options.method, "DELETE");
  const failed = fake([session, { data: [] }, { body: null, status: 204 }]);
  await assert.rejects(smokeShowcase(settings(env), failed), /sample listings/);
  assert.equal(failed.calls.at(-1).options.method, "DELETE");
  const malformed = fake([
    { ...session, roles: [] },
    { body: null, status: 204 },
  ]);
  await assert.rejects(smokeShowcase(settings(env), malformed), /role/);
  assert.equal(malformed.calls.at(-1).options.method, "DELETE");
});

test("signed build API selection never falls back across hosted and account-based production", () => {
  const { signedBuildApiUrl } = require("./deploy-application.cjs");
  const urls = {
    APP_API_URL: "https://hosted.example.com",
    PRODUCTION_API_URL: "https://real.example.com",
  };
  assert.equal(signedBuildApiUrl("hosted", urls), urls.APP_API_URL);
  assert.equal(signedBuildApiUrl("production", urls), urls.PRODUCTION_API_URL);
  assert.throws(() => signedBuildApiUrl("hosted", { PRODUCTION_API_URL: urls.PRODUCTION_API_URL }));
  assert.throws(() => signedBuildApiUrl("production", { APP_API_URL: urls.APP_API_URL }));
  assert.throws(() => signedBuildApiUrl("unexpected", urls));
});

test("a failed hosted photo write prevents release and cleans the probe session", async () => {
  const { smokeShowcase } = require("./deploy-application.cjs");
  const storage = storageResponses();
  storage[3] = { body: { message: "private-storage-error" }, status: 500 };
  const run = fake([smokeSession, smokeListings, ...storage, { body: null, status: 204 }]);
  await assert.rejects(
    smokeShowcase(settings(env), run),
    (error) => /HTTP 500/.test(error.message) && !error.message.includes("private-storage-error"),
  );
  assert.equal(run.calls.at(-1).options.method, "DELETE");
});
