const mongoose = require("mongoose");
const schema = new mongoose.Schema(
  {
    agency: { type: mongoose.Schema.Types.ObjectId, ref: "Agency", required: true },
    listing: { type: mongoose.Schema.Types.ObjectId, ref: "Listing", required: true },
    customer: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    message: { type: String, required: true },
    status: { type: String, enum: ["new", "contacted", "viewing", "won", "lost"], default: "new" },
    assignee: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null },
    viewingAt: Date,
    followUpAt: Date,
    version: { type: Number, default: 0 },
    activityMigrated: { type: Boolean, default: false },
    history: [
      {
        actor: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
        at: Date,
        status: String,
        note: String,
        assignee: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
        viewingAt: Date,
        followUpAt: Date,
        _id: false,
      },
    ],
  },
  { timestamps: true },
);
schema.index({ customer: 1, listing: 1 }, { unique: true });
schema.index({ agency: 1, updatedAt: -1, _id: -1 });
module.exports = mongoose.model("Inquiry", schema);
