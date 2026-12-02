const { test } = require("node:test");
const assert = require("node:assert/strict");
const { createRequire } = require("node:module");
test("hoisted Expo CLI can resolve the workspace router for development", () => {
  const mobile = createRequire(
    require("node:path").resolve(__dirname, "../apps/mobile/package.json"),
  );
  const expo = createRequire(mobile.resolve("expo/package.json"));
  const cli = createRequire(expo.resolve("@expo/cli/package.json"));
  const server = createRequire(cli.resolve("@expo/router-server/package.json"));
  assert(server.resolve("expo-router/internal/testing"));
});
