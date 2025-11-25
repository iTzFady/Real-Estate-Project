const Unit = require("../models/Unit");
const mongoose = require("mongoose");
const fs = require("fs");
const path = require("path");

exports.create = async (req, res) => {
  try {
    if (!req.body) {
      return res.status(400).send();
    }

    if (!req.body.latitude || !req.body.longitude) {
      return res.status(400).json({ message: "Missing coords" });
    }

    if (!req.file) {
      return res.status(400).json({ error: "image is required" });
    }
    const imagePath = req.file.path.replace(/\\/g, "/");

    const unit = await Unit.create({
      title: req.body.title,
      description: req.body.description,
      project: req.body.project,
      developer: req.body.developer,
      zone: req.body.zone,
      price: req.body.price,
      image: imagePath,
      location: {
        type: "Point",
        coordinates: [Number(req.body.longitude), Number(req.body.latitude)],
      },
    });

    res.status(201).json(unit);
  } catch (err) {
    if (req.file && req.file.path) {
      fs.unlinkSync(req.file.path);
    }
    console.error("unit.create error", err);
    res.status(500).json({ message: "Server error" });
  }
};
exports.list = async (req, res) => {
  try {
    const filter = {};
    if (req.query.developerId) filter.developerId = req.query.developerId;
    if (req.query.zoneId) filter.zoneId = req.query.zoneId;
    const items = await Unit.find(filter)
      .populate("project", "name description developer zone")
      .populate("developer", "name contact email")
      .populate("zone", "name description geometry")
      .limit(100);

    res.json(items);
  } catch (err) {
    console.error("unit.list error", err);
    res.status(500).json({ message: "Server error" });
  }
};
exports.search = async (req, res) => {
  try {
    const userLat = parseFloat(req.query.userLat);
    const userLng = parseFloat(req.query.userLng);
    if (Number.isNaN(userLat) || Number.isNaN(userLng)) {
      return res
        .status(400)
        .json({ message: "userLat & userLng required and must be numbers" });
    }

    const radiusKm = req.query.radius ? parseFloat(req.query.radius) : 10;
    const maxDistanceMeters = radiusKm * 1000;
    const page = Math.max(1, parseInt(req.query.page || "1", 10));
    const limit = Math.min(100, parseInt(req.query.limit || "20", 10));
    const skip = (page - 1) * limit;

    const nearPoint = { type: "Point", coordinates: [userLng, userLat] };

    const pipeline = [];

    pipeline.push({
      $geoNear: {
        near: nearPoint,
        distanceField: "distanceMeters",
        spherical: true,
        maxDistance: maxDistanceMeters,
      },
    });

    pipeline.push({
      $project: {
        title: 1,
        description: 1,
        price: 1,
        developer: 1,
        zone: 1,
        project: 1,
        images: 1,
        location: 1,
        distanceMeters: 1,
      },
    });

    pipeline.push({
      $facet: {
        data: [{ $skip: skip }, { $limit: limit }],
        totalCount: [{ $count: "count" }],
      },
    });

    const aggResult = await Unit.aggregate(pipeline);

    const facet = aggResult[0] || { data: [], totalCount: [] };
    const data = facet.data || [];
    const total =
      facet.totalCount && facet.totalCount[0] && facet.totalCount[0].count
        ? facet.totalCount[0].count
        : 0;

    const mapped = data.map((item) => ({
      ...item,
      distanceKm:
        item.distanceMeters != null ? item.distanceMeters / 1000 : null,
    }));

    res.json({
      meta: { page, limit, total },
      data: mapped,
    });
  } catch (err) {
    console.error("unit.search error", err);
    res.status(500).json({ message: "Server error" });
  }
};
exports.get = async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id))
      return res.status(400).json({ message: "Invalid ID" });
    const item = await Unit.findById(req.params.id)
      .populate("project", "name description")
      .populate("developer", "name contact email")
      .populate("zone", "name description geometry");
    if (!item) return res.status(404).json({ message: "Unit not found" });
    res.json(item);
  } catch (err) {
    console.error("unit.get error", err);
    res.status(500).json({ message: "Server error" });
  }
};
exports.update = async (req, res) => {
  try {
    const update = { ...req.body };
    if (req.body.latitude !== undefined && req.body.longitude !== undefined) {
      update.location = {
        type: "Point",
        coordinates: [Number(req.body.longitude), Number(req.body.latitude)],
      };
    }

    const item = await Unit.findByIdAndUpdate(req.params.id, update, {
      new: true,
    });
    if (!item) return res.status(404).json({ message: "Unit not found" });
    res.json(item);
  } catch (err) {
    console.error("unit.update error", err);
    res.status(500).json({ message: "Server error" });
  }
};

exports.remove = async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id))
      return res.status(400).json({ message: "Invalid ID" });
    const item = await Unit.findByIdAndDelete(req.params.id);
    if (!item) return res.status(404).json({ message: "Unit not found" });
    res.status(204).send();
  } catch (err) {
    console.error("unit.remove error", err);
    res.status(500).json({ message: "Server error" });
  }
};
