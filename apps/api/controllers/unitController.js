const Unit = require("../models/Unit");
const v = require("../lib/validation");
module.exports = require("./catalogController")("unit");
module.exports.search = async (req, res) => {
  const { point, radius, page, limit } = v.searchOptions(req.query);
  const result = await Unit.aggregate([
    {
      $geoNear: {
        near: point,
        key: "location",
        distanceField: "distanceMeters",
        spherical: true,
        maxDistance: radius * 1000,
        query: v.filters(req.query),
      },
    },
    { $sort: { distanceMeters: 1, _id: 1 } },
    {
      $facet: {
        data: [{ $skip: (page - 1) * limit }, { $limit: limit }],
        totalCount: [{ $count: "count" }],
      },
    },
  ]);
  const facet = result[0] || { data: [], totalCount: [] };
  const data = await Unit.populate(facet.data, [
    { path: "developer", select: "name" },
    { path: "zone", select: "name" },
    { path: "project", select: "name" },
  ]);
  res.json({
    meta: { page, limit, total: facet.totalCount[0]?.count || 0 },
    data: data.map((item) => ({ ...item, distanceKm: item.distanceMeters / 1000 })),
  });
};
