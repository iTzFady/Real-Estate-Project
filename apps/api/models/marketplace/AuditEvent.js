const mongoose = require("mongoose");
const schema = new mongoose.Schema(
  {
    agency: { type: mongoose.Schema.Types.ObjectId, ref: "Agency", required: true },
    actor: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    action: { type: String, required: true },
    resource: mongoose.Schema.Types.ObjectId,
    version: Number,
    status: String,
  },
  { timestamps: { createdAt: true, updatedAt: false } },
);
schema.index({ agency: 1, createdAt: -1 });
module.exports = mongoose.model("MarketplaceAuditEvent", schema);
