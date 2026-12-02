const v = require("../lib/validation");
const { models } = require("./catalog");
function options(kind, query) {
  if (query.summary !== undefined && query.summary !== "1") v.fail("summary must be 1");
  if (Object.keys(query).some((key) => /^(q|summary)\[/.test(key))) v.fail("Invalid query");
  const summary = query.summary === "1";
  const page = v.integer(query.page, "page", 1, 1000000);
  const limit = v.integer(query.limit, "limit", summary ? 20 : 100, 100);
  const filter = ["unit", "project"].includes(kind) ? v.filters(query) : {};
  if (kind === "project") delete filter.project;
  if (query.q !== undefined) {
    if (typeof query.q !== "string" || query.q.trim().length > 100)
      v.fail("q must be a string of at most 100 characters");
    const search = query.q.trim();
    if (search)
      filter[kind === "unit" ? "title" : "name"] = {
        $regex: search.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"),
        $options: "i",
      };
  }
  return { summary, filter, skip: (page - 1) * limit, limit };
}
async function summaryList(kind, { filter, skip, limit, details = false }) {
  const Model = models[kind];
  if (kind === "project") {
    const pipeline = [
      { $match: filter },
      { $sort: { _id: 1 } },
      { $skip: skip },
      { $limit: limit },
      { $project: { ...(details ? {} : { description: 0 }), __v: 0 } },
      {
        $lookup: {
          from: "units",
          localField: "_id",
          foreignField: "project",
          pipeline: [
            {
              $group: {
                _id: null,
                count: { $sum: 1 },
                price: { $min: { $cond: [{ $gt: ["$price", 0] }, "$price", null] } },
                currencies: { $addToSet: { $ifNull: ["$currency", "USD"] } },
              },
            },
          ],
          as: "stats",
        },
      },
      { $set: { stats: { $arrayElemAt: ["$stats", 0] } } },
      {
        $set: {
          unitCount: { $ifNull: ["$stats.count", 0] },
          startingPrice: {
            $cond: [
              { $eq: [{ $size: { $ifNull: ["$stats.currencies", []] } }, 1] },
              { $ifNull: ["$stats.price", null] },
              null,
            ],
          },
          startingCurrency: {
            $cond: [
              {
                $and: [
                  { $eq: [{ $size: { $ifNull: ["$stats.currencies", []] } }, 1] },
                  { $gt: ["$stats.price", 0] },
                ],
              },
              { $arrayElemAt: ["$stats.currencies", 0] },
              null,
            ],
          },
        },
      },
      { $unset: "stats" },
    ];
    for (const [field, collection] of [
      ["developer", "developers"],
      ["zone", "zones"],
    ]) {
      pipeline.push({
        $lookup: {
          from: collection,
          localField: field,
          foreignField: "_id",
          pipeline: [{ $project: { name: 1 } }],
          as: field,
        },
      });
      pipeline.push({ $set: { [field]: { $arrayElemAt: [`$${field}`, 0] } } });
    }
    return Model.aggregate(pipeline).option({ maxTimeMS: 5000 });
  }
  let query = Model.find(filter)
    .select(details ? "-__v" : "-description -__v")
    .sort({ _id: 1 })
    .skip(skip)
    .limit(limit)
    .maxTimeMS(5000);
  if (kind === "unit")
    for (const path of ["developer", "zone", "project"])
      query = query.populate({ path, select: "name" });
  if (kind === "developer") query = query.populate("projectCount");
  if (kind === "zone") query = query.populate("projectCount").populate("unitCount");
  return query.lean();
}
module.exports = { options, summaryList };
