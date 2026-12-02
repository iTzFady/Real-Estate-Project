// Read-only sample catalog. This adapter never falls through to a network client.
const id = (n) => n.toString(16).padStart(24, "0");
const developers = [
  {
    _id: id(1),
    name: "Northline Developments",
    description: "Residential developments designed around everyday living.",
    projectCount: 2,
  },
  {
    _id: id(2),
    name: "Studio Living",
    description: "Thoughtfully planned homes and shared spaces.",
    projectCount: 1,
  },
];
const zones = [
  {
    _id: id(10),
    name: "Garden District",
    city: "Cairo",
    description: "A neighborhood with green space and quiet streets.",
    projectCount: 2,
    unitCount: 4,
  },
  {
    _id: id(11),
    name: "Riverside",
    city: "Cairo",
    description: "A waterfront neighborhood with room to explore.",
    projectCount: 1,
    unitCount: 2,
  },
];
const projects = [
  {
    _id: id(20),
    name: "The Garden Collection",
    description: "A collection of homes set around landscaped gardens.",
    developer: developers[0],
    zone: zones[0],
    unitCount: 2,
    startingPrice: 245000,
    startingCurrency: "USD",
  },
  {
    _id: id(21),
    name: "Riverside Residences",
    description: "Residences with generous space and river views.",
    developer: developers[0],
    zone: zones[1],
    unitCount: 2,
    startingPrice: 320000,
    startingCurrency: "USD",
  },
  {
    _id: id(22),
    name: "Courtyard Living",
    description: "Homes organized around a shared courtyard.",
    developer: developers[1],
    zone: zones[0],
    unitCount: 2,
    startingPrice: 280000,
    startingCurrency: "USD",
  },
];
const names = [
  "The garden residence",
  "A quieter kind of living",
  "Room for a new perspective",
  "Morning light, riverside",
  "A place to slow down",
  "Your next favorite corner",
];
const units = names.map((title, index) => {
  const project = projects[Math.floor(index / 2)];
  return {
    _id: id(100 + index),
    title,
    description:
      "Explore the property details, project and neighborhood. Connect to the service to contact an agency or manage listings.",
    price: [245000, 275000, 320000, 360000, 280000, 295000][index],
    currency: "USD",
    developer: project.developer,
    zone: project.zone,
    project: { _id: project._id, name: project.name },
    location: { type: "Point", coordinates: [31 + index / 100, 30 + index / 100] },
  };
});
const sets = { developer: developers, zone: zones, project: projects, unit: units };
function error(config, status, message) {
  const e = new Error(message);
  e.response = { status, data: { message }, config };
  return Promise.reject(e);
}
async function demoAdapter(config) {
  const url = new URL(config.url, "https://preview.invalid");
  const method = (config.method || "get").toLowerCase();
  if (url.pathname === "/api/users/logout" && method === "post")
    return { data: null, status: 204, statusText: "No Content", headers: {}, config };
  if (method !== "get")
    return error(
      config,
      403,
      "Editing is unavailable offline. Connect to the service to manage your account and listings.",
    );
  if (url.pathname === "/api/users/profile")
    return {
      data: { id: "demo", name: "Guest", role: "user" },
      status: 200,
      statusText: "OK",
      headers: {},
      config,
    };
  const match = url.pathname.match(
    /^\/api\/(unit|project|developer|zone)\/list(?:\/([a-f\d]{24}))?$/,
  );
  if (!match) return error(config, 404, "Connect to the service to use this feature.");
  const kind = match[1],
    params = { ...Object.fromEntries(url.searchParams), ...config.params };
  let data = sets[kind];
  if (match[2]) {
    data = data.find((item) => item._id === match[2]);
    if (!data) return error(config, 404, "Listing not found");
  } else {
    if (params.q) {
      const q = String(params.q).trim().toLowerCase();
      data = data.filter((item) => (item.title || item.name).toLowerCase().includes(q));
    }
    for (const field of ["developer", "project", "zone"])
      if (params[`${field}Id`])
        data = data.filter((item) => item[field]?._id === params[`${field}Id`]);
    const page = Number(params.page || 1),
      limit = Number(params.limit || 20);
    data = data.slice((page - 1) * limit, page * limit);
  }
  return {
    data: JSON.parse(JSON.stringify(data)),
    status: 200,
    statusText: "OK",
    headers: {},
    config,
  };
}
module.exports = { demoAdapter };
