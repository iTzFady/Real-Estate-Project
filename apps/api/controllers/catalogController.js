const catalog = require("../services/catalog");
const v = require("../lib/validation");
const { cleanup } = require("../lib/uploads");
const populations = {
  developer: ["projectCount", "projects"],
  zone: ["projectCount", "unitCount"],
  project: ["developer", "zone", "units", "unitCount"],
  unit: ["developer", "zone", "project"],
};
function populate(query, kind) {
  for (const field of populations[kind]) query.populate(field);
  return query;
}
function controller(kind) {
  const Model = catalog.models[kind];
  return {
    async create(req, res, next) {
      try {
        const item = await catalog.save(kind, req.body, null, req.file?.publicPath);
        res.status(201).json(item);
      } catch (error) {
        await cleanup(req.file);
        next(error);
      }
    },
    async update(req, res, next) {
      try {
        const item = await catalog.save(kind, req.body, req.params.id, req.file?.publicPath);
        res.json(item);
      } catch (error) {
        await cleanup(req.file);
        next(error);
      }
    },
    async list(req, res) {
      const { options, summaryList } = require("../services/catalogRead");
      const opts = options(kind, req.query);
      if (opts.summary) return res.json(await summaryList(kind, opts));
      const items = await populate(Model.find(opts.filter), kind)
        .sort({ _id: 1 })
        .skip(opts.skip)
        .limit(opts.limit)
        .maxTimeMS(5000);
      res.json(items);
    },
    async get(req, res) {
      v.objectId(req.params.id);
      if (req.query.compact !== undefined && req.query.compact !== "1") v.fail("compact must be 1");
      if (req.query.compact === "1") {
        const { summaryList } = require("../services/catalogRead");
        const items = await summaryList(kind, {
          filter: { _id: new (require("mongoose").Types.ObjectId)(req.params.id) },
          skip: 0,
          limit: 1,
          details: true,
        });
        if (!items[0]) v.fail(`${Model.modelName} not found`, 404);
        return res.json(items[0]);
      }
      const item = await populate(Model.findById(req.params.id), kind);
      if (!item) v.fail(`${Model.modelName} not found`, 404);
      res.json(item);
    },
    async remove(req, res) {
      await catalog.remove(kind, req.params.id);
      res.status(204).send();
    },
  };
}
module.exports = controller;
