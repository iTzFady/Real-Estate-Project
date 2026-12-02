const mongoose = require("mongoose");
const schema = new mongoose.Schema({
  _id: String,
  user: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
  purpose: { type: String, enum: ["reset", "verify"], required: true },
  expiresAt: { type: Date, required: true, expires: 0 },
});
module.exports = mongoose.model("AccountToken", schema);
