const mongoose = require("mongoose");
const member = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    role: { type: String, enum: ["owner", "agent"], required: true },
  },
  { _id: false },
);
const schema = new mongoose.Schema(
  {
    showcaseSession: { type: mongoose.Schema.Types.ObjectId, default: null, index: true },
    name: { type: String, required: true },
    country: { type: String, required: true },
    owner: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, unique: true },
    status: { type: String, enum: ["pending", "active", "suspended"], default: "pending" },
    members: { type: [member], required: true },
    reviewedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
    reviewedAt: Date,
  },
  { timestamps: true },
);
schema.index({ "members.user": 1 });
schema.index({ status: 1, country: 1 });
module.exports = mongoose.model("Agency", schema);
