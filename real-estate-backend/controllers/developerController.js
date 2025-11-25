const Developer = require("../models/Developer");
const mongoose = require("mongoose");
const fs = require("fs");
const path = require("path");
exports.create = async (req, res) => {
  try {
    if (!req.body || req.body === "") return res.status(400).send();

    if (!req.file) {
      return res.status(400).json({ error: "logo is required" });
    }

    const imagePath = req.file.path.replace(/\\/g, "/");
    const p = await Developer.create({
      name: req.body.name,
      description: req.body.description,
      logo: imagePath,
    });
    res.status(201).json(p);
  } catch (err) {
    if (req.file && req.file.path) {
      fs.unlinkSync(req.file.path);
    }
    console.error(err);
    res.status(500).json({ message: "Server Error" });
  }
};
exports.list = async (req, res) => {
  try {
    const items = await Developer.find()
      .populate("projectCount")
      .populate("projects")
      .limit(100);

    res.json(items);
  } catch (err) {
    console.error("developer.list error", err);
    res.status(500).json({ message: "Server error" });
  }
};
exports.get = async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id))
      return res.status(400).json({ message: "Invalid ID" });
    const item = await Developer.findById(req.params.id)
      .populate("projectCount")
      .populate("projects");
    if (!item) return res.status(404).json({ message: "Developer not found" });
    res.json(item);
  } catch (err) {
    console.error("developer.get error", err);
    res.status(500).json({ message: "Server error" });
  }
};
exports.update = async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id))
      return res.status(400).json({ message: "Invalid ID" });
    if (!req.body || req.body === "") return res.status(400).send();
    const item = await Developer.findByIdAndUpdate(req.params.id, req.body, {
      new: true,
    });
    res.json(item);
  } catch (err) {
    console.error("developer.update error", err);
    res.status(500).json({ message: "Server error" });
  }
};
exports.remove = async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id))
      return res.status(400).json({ message: "Invalid ID" });
    const item = await Developer.findByIdAndDelete(req.params.id);
    if (!item) return res.status(404).json({ message: "Developer not found" });
    res.status(204).send();
  } catch (err) {
    console.error("developer.remove error", err);
    res.status(500).json({ message: "Server error" });
  }
};
