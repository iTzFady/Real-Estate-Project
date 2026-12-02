const mongoose = require("mongoose");
const Developer = require("../models/Developer");
const Project = require("../models/Project");
const Unit = require("../models/Unit");
const Zone = require("../models/Zone");
const v = require("../lib/validation");

const models = { developer: Developer, project: Project, unit: Unit, zone: Zone };
const allowed = {
  developer: ["name", "description"],
  zone: ["name", "description", "city", "region"],
  project: ["name", "description", "developer", "zone"],
  unit: [
    "title",
    "description",
    "project",
    "developer",
    "zone",
    "price",
    "currency",
    "latitude",
    "longitude",
  ],
};
const currencies = ["USD", "EGP", "EUR", "GBP", "SAR", "AED"];
function validate(kind, body, creating, imageOnly = false) {
  const data = v.fields(body, allowed[kind], imageOnly);
  const required =
    kind === "unit"
      ? ["title", "description", "project", "price"]
      : kind === "project"
        ? ["name", "description", "developer", "zone"]
        : ["name", "description"];
  if (creating)
    for (const key of required) if (data[key] === undefined) v.fail(`${key} is required`);
  for (const key of ["name", "title", "description", "city", "region"]) {
    if (data[key] !== undefined)
      data[key] = v.text(data[key], key, key === "description" ? 5000 : 200);
  }
  for (const key of ["developer", "zone", "project"])
    if (data[key] !== undefined) data[key] = v.objectId(data[key], key);
  if (data.price !== undefined)
    data.price = v.number(data.price, "price", Number.MIN_VALUE, Number.MAX_SAFE_INTEGER);
  if (data.currency !== undefined && !currencies.includes(data.currency))
    v.fail("Unsupported currency");
  if (kind === "unit") {
    const point = v.location(data, creating);
    if (point) data.location = point;
    delete data.latitude;
    delete data.longitude;
  }
  return data;
}
// Every child mutation writes its parents. This creates write conflicts with
// parent deletion/reassignment, so MongoDB retries against a current snapshot.
async function lock(Model, id, session, required = true) {
  const item = await Model.findOneAndUpdate(
    { _id: id },
    { $inc: { __v: 1 } },
    { new: true, session },
  );
  if (!item && required) v.fail(`${Model.modelName} not found`, 400);
  return item;
}
async function references(kind, data, item, session) {
  if (kind === "project") {
    const developer = data.developer || item?.developer?.toString();
    const zone = data.zone || item?.zone?.toString();
    if (
      item &&
      ((data.developer && data.developer !== item.developer.toString()) ||
        (data.zone && data.zone !== item.zone.toString()))
    ) {
      if (await Unit.exists({ project: item._id }).session(session)) {
        v.fail("Cannot change project developer or zone while it contains units", 409);
      }
    }
    await lock(Developer, developer, session);
    await lock(Zone, zone, session);
  }
  if (kind === "unit") {
    const projectId = data.project || item?.project?.toString();
    if (!projectId) v.fail("project is required");
    const project = await lock(Project, projectId, session);
    // Also lock the old parent when moving a unit between projects.
    if (item?.project && item.project.toString() !== projectId)
      await lock(Project, item.project, session, false);
    for (const field of ["developer", "zone"]) {
      if (data[field] && data[field] !== project[field].toString())
        v.fail(`${field} must match the project`);
      data[field] = project[field];
    }
    await lock(Developer, project.developer, session);
    await lock(Zone, project.zone, session);
  }
}
async function save(kind, body, id, image) {
  const initial = validate(kind, body, !id, !!id && !!image);
  if (id) v.objectId(id);
  if (!id && !image) v.fail(`${kind === "developer" ? "logo" : "image"} is required`);
  return mongoose.connection.transaction(async (session) => {
    const data = { ...initial };
    const Model = models[kind];
    const item = id ? await Model.findById(id).session(session) : null;
    if (id && !item) v.fail(`${Model.modelName} not found`, 404);
    await references(kind, data, item, session);
    if (image) data[kind === "developer" ? "logo" : "image"] = image;
    if (!id) return (await Model.create([data], { session }))[0];
    item.set(data);
    // A real write is necessary even if the submitted values are unchanged.
    item.increment();
    return item.save({ session });
  });
}
async function remove(kind, id) {
  v.objectId(id);
  await mongoose.connection.transaction(async (session) => {
    const Model = models[kind];
    // Lock before checking dependents; snapshot reads alone permit write skew.
    const item = await Model.findOneAndUpdate(
      { _id: id },
      { $inc: { __v: 1 } },
      { new: true, session },
    );
    if (!item) v.fail(`${Model.modelName} not found`, 404);
    const filter = { [kind]: item._id };
    if (kind !== "unit") {
      if (
        (kind !== "project" && (await Project.exists(filter).session(session))) ||
        (await Unit.exists(filter).session(session))
      )
        v.fail(`Cannot delete ${kind} with dependent records`, 409);
    } else {
      if (item.project) await lock(Project, item.project, session, false);
      if (item.developer) await lock(Developer, item.developer, session, false);
      if (item.zone) await lock(Zone, item.zone, session, false);
    }
    if (kind === "project") {
      await lock(Developer, item.developer, session, false);
      await lock(Zone, item.zone, session, false);
    }
    await Model.deleteOne({ _id: id }, { session });
  });
}
module.exports = { models, save, remove, currencies };
