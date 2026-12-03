const mongoose = require("mongoose");
const schema = new mongoose.Schema(
  {
    publicId: { type: String, required: true, unique: true },
    showcaseSession: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "ShowcaseSession",
      default: null,
      index: true,
    },
    pendingUntil: { type: Date, default: null },
  },
  { timestamps: true },
);
// A durable reservation precedes the external upload. Cleanup must not forget a timed-out upload.
module.exports = mongoose.model("UploadAsset", schema);
