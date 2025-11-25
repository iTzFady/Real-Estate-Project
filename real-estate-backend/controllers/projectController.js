const Project = require("../models/Project");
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

    const p = await Project.create({
      name: req.body.name,
      developer: req.body.developer,
      zone: req.body.zone,
      description: req.body.description,
      image: imagePath,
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
    const items = await Project.find()
      .populate("developer", "name")
      .populate("zone", "name")
      .populate("units")
      .populate("unitCount")
      .limit(100);
    res.json(items);
  } catch (err) {
    console.error("project.list error", err);
    res.status(500).json({ message: "Server error" });
  }
};
exports.get = async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id))
      return res.status(400).json({ message: "Invalid ID" });
    const item = await Project.findById(req.params.id)
      .populate("developer", "name")
      .populate("zone", "name")
      .populate("units")
      .populate("unitCount");
    if (!item) return res.status(404).json({ message: "Project not found" });
    res.json(item);
  } catch (err) {
    console.error("project.get error", err);
    res.status(500).json({ message: "Server error" });
  }
};
exports.update = async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id))
      return res.status(400).json({ message: "Invalid ID" });
    if (!req.body || req.body === "") return res.status(400).send();
    const item = await Project.findByIdAndUpdate(req.params.id, req.body, {
      new: true,
    });
    res.json(item);
  } catch (err) {
    console.error("project.update error", err);
    res.status(500).json({ message: "Server error" });
  }
};
exports.remove = async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id))
      return res.status(400).json({ message: "Invalid ID" });
    const item = await Project.findByIdAndDelete(req.params.id);
    if (!item) return res.status(404).json({ message: "Project not found" });
    res.status(204).send();
  } catch (err) {
    console.error("project.remove error", err);
    res.status(500).json({ message: "Server error" });
  }
};
