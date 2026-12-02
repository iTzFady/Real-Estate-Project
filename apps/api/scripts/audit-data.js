// Read-only: reports identifiers and problem types, never user credentials.
const path = require("node:path");
require("dotenv").config({ path: path.join(__dirname, "../.env"), quiet: true });
const mongoose = require("mongoose");
const { currencies } = require("../services/catalog");
async function audit() {
  if (!process.env.MONGO_URL) throw new Error("MONGO_URL is required");
  await mongoose.connect(process.env.MONGO_URL, { autoIndex: false, autoCreate: false });
  const db = mongoose.connection.db;
  const [developers, zones, projects] = await Promise.all([
    db
      .collection("developers")
      .find({}, { projection: { _id: 1 } })
      .toArray(),
    db
      .collection("zones")
      .find({}, { projection: { _id: 1 } })
      .toArray(),
    db.collection("projects").find({}).toArray(),
  ]);
  const developerIds = new Set(developers.map((d) => String(d._id)));
  const zoneIds = new Set(zones.map((z) => String(z._id)));
  const projectMap = new Map(projects.map((p) => [String(p._id), p]));
  let count = 0;
  function issue(collection, id, problem) {
    count++;
    console.log(JSON.stringify({ collection, id: String(id), problem }));
  }
  for (const project of projects) {
    if (!developerIds.has(String(project.developer)))
      issue("projects", project._id, "missing_developer");
    if (!zoneIds.has(String(project.zone))) issue("projects", project._id, "missing_zone");
  }
  // Use raw documents so Mongoose defaults cannot hide missing legacy values.
  for await (const unit of db.collection("units").find({})) {
    const project = projectMap.get(String(unit.project));
    if (!project) issue("units", unit._id, "missing_project");
    for (const field of ["developer", "zone"]) {
      const ids = field === "developer" ? developerIds : zoneIds;
      if (!ids.has(String(unit[field]))) issue("units", unit._id, `missing_${field}`);
      if (project && String(project[field]) !== String(unit[field]))
        issue("units", unit._id, `project_${field}_mismatch`);
    }
    if (!Number.isFinite(unit.price) || unit.price <= 0 || unit.price > Number.MAX_SAFE_INTEGER)
      issue("units", unit._id, "invalid_price");
    if (!currencies.includes(unit.currency))
      issue("units", unit._id, "currency_requires_confirmation");
    const c = unit.location?.coordinates;
    if (
      unit.location?.type !== "Point" ||
      !Array.isArray(c) ||
      c.length !== 2 ||
      !c.every(Number.isFinite) ||
      Math.abs(c[0]) > 180 ||
      Math.abs(c[1]) > 90
    )
      issue("units", unit._id, "invalid_coordinates");
    if (!unit.image) issue("units", unit._id, "missing_image");
  }
  const normalized = new Map();
  for await (const user of db.collection("users").find({}, { projection: { email: 1 } })) {
    if (typeof user.email !== "string") {
      issue("users", user._id, "invalid_email");
      continue;
    }
    const email = user.email.trim().toLowerCase();
    if (email !== user.email) issue("users", user._id, "email_requires_normalization");
    if (normalized.has(email)) issue("users", user._id, "normalized_email_collision");
    normalized.set(email, user._id);
  }
  console.log(JSON.stringify({ issues: count }));
  process.exitCode = count ? 1 : 0;
}
audit()
  .catch((error) => {
    console.error("Audit failed:", error.name);
    process.exitCode = 2;
  })
  .finally(() => mongoose.disconnect());
