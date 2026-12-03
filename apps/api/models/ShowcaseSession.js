const mongoose = require("mongoose");
const schema = new mongoose.Schema(
  {
    slot: { type: Number, required: true, unique: true },
    expiresAt: { type: Date, required: true },
    roles: [
      { user: { type: mongoose.Schema.Types.ObjectId, ref: "User" }, label: String, _id: false },
    ],
    writesUsed: { type: Number, default: 0 },
    listingsUsed: { type: Number, default: 0 },
    uploadsUsed: { type: Number, default: 0 },
    imagesUsed: { type: Number, default: 0 },
  },
  { timestamps: true },
);
schema.index({ expiresAt: 1 });
// Cleanup owns expiration: deleting the parent with TTL alone would orphan child fixtures/files.
module.exports = mongoose.model("ShowcaseSession", schema);
