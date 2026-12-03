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

test("mobile source module names resolve unambiguously on case-insensitive filesystems", () => {
  const fs = require("node:fs");
  const path = require("node:path");
  const collisions = [];
  function inspect(directory) {
    const stems = new Map();
    for (const entry of fs.readdirSync(directory, { withFileTypes: true })) {
      if (["node_modules", "dist", ".expo", "android", "ios"].includes(entry.name)) continue;
      const file = path.join(directory, entry.name);
      if (entry.isDirectory()) {
        inspect(file);
        continue;
      }
      if (!/\.[jt]sx?$/.test(entry.name)) continue;
      const stem = entry.name.replace(/\.[^.]+$/, "").toLowerCase();
      if (stems.has(stem)) collisions.push([stems.get(stem), file]);
      else stems.set(stem, file);
    }
  }
  inspect(path.resolve(__dirname, "../apps/mobile"));
  assert.deepEqual(
    collisions,
    [],
    "Metro and ESLint try file extensions in order; a case-insensitive filesystem must not resolve a different module",
  );
});
