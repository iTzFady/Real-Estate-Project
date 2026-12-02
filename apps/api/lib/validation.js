const mongoose = require("mongoose");

function fail(message, status = 400) {
  const error = new Error(message);
  error.status = status;
  throw error;
}
function objectId(value, field = "id") {
  if (typeof value !== "string" || !/^[a-f\d]{24}$/i.test(value)) fail(`Invalid ${field}`);
  return value.toLowerCase();
}
function fields(body, allowed, allowEmpty = false) {
  if (!body || typeof body !== "object" || Array.isArray(body)) fail("Request body is required");
  for (const key of Object.keys(body)) {
    if (!allowed.includes(key)) fail(`Unknown field: ${key}`);
  }
  if (!allowEmpty && !Object.keys(body).length) fail("At least one field is required");
  return { ...body };
}
function text(value, field, max = 5000) {
  if (typeof value !== "string" || !value.trim() || value.trim().length > max) {
    fail(`${field} must be a nonempty string of at most ${max} characters`);
  }
  return value.trim();
}
function number(value, field, min, max) {
  if (
    !["string", "number"].includes(typeof value) ||
    (typeof value === "string" && !/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)$/.test(value)) ||
    !Number.isFinite(Number(value)) ||
    Number(value) < min ||
    Number(value) > max
  ) {
    fail(`Invalid ${field}`);
  }
  return Number(value);
}
function location(body, required = false) {
  const hasLat = body.latitude !== undefined;
  const hasLng = body.longitude !== undefined;
  if (!required && !hasLat && !hasLng) return undefined;
  if (!hasLat || !hasLng) fail("Both latitude and longitude are required");
  return {
    type: "Point",
    coordinates: [
      number(body.longitude, "longitude", -180, 180),
      number(body.latitude, "latitude", -90, 90),
    ],
  };
}
function filters(query) {
  const result = {};
  for (const field of ["developer", "zone", "project"]) {
    const value = query[`${field}Id`];
    if (value !== undefined)
      result[field] = new mongoose.Types.ObjectId(objectId(value, `${field}Id`));
  }
  return result;
}
function integer(value, field, fallback, max) {
  if (value === undefined) return fallback;
  const n = number(value, field, 1, max);
  if (!Number.isSafeInteger(n)) fail(`${field} must be an integer`);
  return n;
}
function searchOptions(query) {
  const point = location({ latitude: query.userLat, longitude: query.userLng }, true);
  return {
    point,
    radius: query.radius === undefined ? 10 : number(query.radius, "radius", Number.MIN_VALUE, 200),
    page: integer(query.page, "page", 1, 1000000),
    limit: integer(query.limit, "limit", 20, 100),
  };
}
module.exports = {
  fail,
  objectId,
  fields,
  text,
  number,
  location,
  filters,
  integer,
  searchOptions,
};
