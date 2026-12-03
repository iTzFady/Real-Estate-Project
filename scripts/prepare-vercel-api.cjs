const fs = require("node:fs");
const path = require("node:path");
const root = path.resolve(__dirname, "..");
fs.mkdirSync(path.join(root, "public/assets"), { recursive: true });
fs.cpSync(path.join(root, "apps/api/assets"), path.join(root, "public/assets"), {
  recursive: true,
});
