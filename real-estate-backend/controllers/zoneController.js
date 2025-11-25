const Zone = require("../models/Zone");
const mongoose = require("mongoose");
const fs = require("fs");
const path = require("path");
exports.create = async (req, res) => {
  try {
    if (!req.body || req.body === "") return res.status(400).send();

    if (!req.file) {
      return res.status(400).json({ error: "image is required" });
    }
    const imagePath = req.file.path.replace(/\\/g, "/");

    const p = await Zone.create({
      name: req.body.name,
      image: imagePath,
      description: req.body.description,
      city: req.body.city,
      region: req.body.region,
    });
    res.status(201).json(p);
  } catch (err) {
    if (req.file && req.file.path) {
      fs.unlinkSync(req.file.path);
    }
    res.status(500).json({ message: "Server Error" });
  }
};
exports.list = async (req, res) => {
  try {
    const items = await Zone.find()
      .populate("projectCount")
      .populate("unitCount")
      .limit(100);
    res.json(items);
  } catch (err) {
    console.error("zone.list error", err);
    res.status(500).json({ message: "Server error" });
  }
};
exports.get = async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id))
      return res.status(400).json({ message: "Invalid ID" });
    const item = await Zone.findById(req.params.id)
      .populate("projectCount")
      .populate("unitCount");
    if (!item) return res.status(404).json({ message: "Zone not found" });
    res.json(item);
  } catch (err) {
    console.error("zone.get error", err);
    res.status(500).json({ message: "Server error" });
  }
};
exports.update = async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id))
      return res.status(400).json({ message: "Invalid ID" });
    if (!req.body || req.body === "") return res.status(400).send();
    const item = await Zone.findByIdAndUpdate(req.params.id, req.body, {
      new: true,
    });
    res.json(item);
  } catch (err) {
    console.error("zone.update error", err);
    res.status(500).json({ message: "Server error" });
  }
};
exports.remove = async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id))
      return res.status(400).json({ message: "Invalid ID" });

    const item = await Zone.findByIdAndDelete(req.params.id);
    if (!item) return res.status(404).json({ message: "Zone not found" });
    res.status(204).send();
  } catch (err) {
    console.error("zone.remove error", err);
    res.status(500).json({ message: "Server error" });
  }
};
