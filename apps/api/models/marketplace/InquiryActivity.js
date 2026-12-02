const mongoose = require("mongoose");
const schema = new mongoose.Schema(
  {
    agency: { type: mongoose.Schema.Types.ObjectId, ref: "Agency", required: true },
    inquiry: { type: mongoose.Schema.Types.ObjectId, ref: "Inquiry", required: true },
    actor: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
    at: { type: Date, required: true },
    status: String,
    note: String,
    assignee: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
    viewingAt: Date,
    followUpAt: Date,
  },
  { timestamps: true },
);
schema.index({ agency: 1, inquiry: 1, at: -1, _id: -1 });
module.exports = mongoose.model("InquiryActivity", schema);
