const { test } = require("node:test");
const assert = require("node:assert/strict");
const { guestEnvironment } = require("./guest-dev.cjs");
test("local guest access explicitly enables isolated sessions and disables offline fixtures", () => {
  const source = { PORT: "3100", SHOWCASE_ONLY: "false", EXPO_PUBLIC_DEMO_MODE: "true" };
  const env = guestEnvironment(source);
  assert.equal(env.SHOWCASE_ENABLED, "true");
  assert.equal(env.SHOWCASE_ONLY, "true");
  assert.equal(env.EXPO_PUBLIC_SHOWCASE_MODE, "true");
  assert.equal(env.EXPO_PUBLIC_DEMO_MODE, "false");
  assert.equal(env.EXPO_PUBLIC_API_URL, "http://localhost:3100/");
  assert.equal(env.MARKETPLACE_COUNTRIES, "EG,DE");
  assert.equal(source.SHOWCASE_ONLY, "false");
});
test("local guest access preserves an explicit LAN API URL and operator secrets", () => {
  const env = guestEnvironment({
    EXPO_PUBLIC_API_URL: "http://192.168.1.5:3000/",
    JWT_SECRET: "operator-configured-value",
  });
  assert.equal(env.EXPO_PUBLIC_API_URL, "http://192.168.1.5:3000/");
  assert.equal(env.JWT_SECRET, "operator-configured-value");
  assert.equal(env.RESEND_API_KEY, undefined);
});
