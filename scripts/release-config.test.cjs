const { test } = require("node:test");
const assert = require("node:assert/strict");
const { validatePublicApiUrl } = require("./release-config.cjs");
const { validateStartup } = require("../apps/api/lib/config");
test("release builds reject missing or device-local API endpoints", () => {
  for (const url of [
    undefined,
    "",
    "http://api.company.com",
    "https://localhost",
    "https://10.0.2.2",
    "https://api.company.com/api",
    "https://user:password@api.company.com",
    "https://api.company.com?key=x",
  ])
    assert.throws(() => validatePublicApiUrl(url));
  assert.equal(validatePublicApiUrl("https://api.company.com/"), "https://api.company.com");
});
test("production startup refuses weak secrets, HTTP origins and unsafe proxy trust", () => {
  const env = {
    NODE_ENV: "production",
    MONGO_URL: "mongodb://database",
    JWT_SECRET: "x".repeat(48),
    CLIENT_URL: "https://app.company.com",
    UPLOAD_DIR: "/srv/uploads",
    RESEND_API_KEY: "test-non-secret-provider-key",
    EMAIL_FROM: "security@company.com",
    ACCOUNT_WEB_URL: "https://app.company.com",
    MARKETPLACE_COUNTRIES: "EG,DE",
  };
  assert.equal(validateStartup(env).production, true);
  for (const patch of [
    { JWT_SECRET: "replace-with-a-random-secret-at-least-32-characters" },
    { CLIENT_URL: "http://app.company.com" },
    { CLIENT_URL: "https://app.company.com/path" },
    { CLIENT_URL: "" },
    { UPLOAD_DIR: "./uploads" },
    { TRUST_PROXY: "true" },
    { TRUST_PROXY: "0.0.0.0/0" },
    { PORT: "oops" },
    { AUTH_RATE_LIMIT_MAX: "0" },
    { ACCOUNT_WEB_URL: "http://app.company.com" },
    { ACCOUNT_WEB_URL: "https://app.company.com/reset" },
    { ACCOUNT_WEB_URL: "https://user:pass@app.company.com" },
    { ACCOUNT_WEB_URL: "https://app.company.com?secret=x" },
    { ACCOUNT_WEB_URL: "https://app.company.com#secret" },
    { RESEND_API_KEY: "" },
    { MARKETPLACE_COUNTRIES: "" },
    { MARKETPLACE_COUNTRIES: "ZZ" },
  ])
    assert.throws(() => validateStartup({ ...env, ...patch }));
  assert.deepEqual(validateStartup({ ...env, TRUST_PROXY: "172.30.198.2/32" }).trustProxy, [
    "172.30.198.2/32",
  ]);
});
test("production app configuration cannot enable the sample adapter", () => {
  const names = ["APP_VARIANT", "EXPO_PUBLIC_DEMO_MODE", "EXPO_PUBLIC_API_URL"];
  const saved = Object.fromEntries(names.map((name) => [name, process.env[name]]));
  try {
    process.env.APP_VARIANT = "production";
    process.env.EXPO_PUBLIC_DEMO_MODE = "true";
    delete process.env.EXPO_PUBLIC_API_URL;
    const appConfig = require("../apps/mobile/app.config.js");
    assert.throws(() => appConfig({ config: { plugins: [] } }), /Demo mode cannot/);
    process.env.APP_VARIANT = "preview";
    const result = appConfig({ config: { plugins: [] } });
    assert.equal(result.android.package, "com.faaady.realestateapp.preview");
  } finally {
    for (const name of names)
      if (saved[name] === undefined) delete process.env[name];
      else process.env[name] = saved[name];
  }
});

test("Android release config preserves constructors used by WorkManager reflection", () => {
  const configure = require("../apps/mobile/app.config.js");
  const config = configure({ config: { plugins: [] } });
  const plugin = config.plugins.find(p => Array.isArray(p) && p[0] === "expo-build-properties");
  assert.ok(plugin, "Release constructor keep rules must survive Expo prebuild");
  assert.match(plugin[1].android.extraProguardRules, /extends androidx\.room\.RoomDatabase\s*\{\s*<init>\(\);\s*\}/);
  assert.match(plugin[1].android.extraProguardRules, /extends androidx\.work\.InputMerger\s*\{\s*<init>\(\);\s*\}/);
});
