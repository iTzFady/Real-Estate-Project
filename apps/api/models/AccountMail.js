const mongoose = require("mongoose");
const schema = new mongoose.Schema({
  _id: String,
  user: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
  purpose: String,
  encryptedToken: String,
  expiresAt: { type: Date, required: true, expires: 0 },
  attempts: { type: Number, default: 0 },
  nextAttemptAt: { type: Date, default: Date.now },
  leaseUntil: Date,
  state: { type: String, enum: ["pending", "sent", "failed"], default: "pending" },
});
schema.index({ state: 1, nextAttemptAt: 1 });
module.exports = mongoose.model("AccountMail", schema);
