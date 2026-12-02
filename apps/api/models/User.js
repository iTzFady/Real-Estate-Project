const mongoose = require("mongoose");
const { Schema } = mongoose;

const UserSchema = new Schema({
  email: { type: String, required: true, unique: true, trim: true, lowercase: true },
  password: { type: String, required: true },
  name: { type: String, required: true },
  showcaseSession: { type: Schema.Types.ObjectId, default: null, index: true },
  showcaseReviewer: { type: Boolean, default: false },
  tokenVersion: { type: Number, default: 0 },
  emailVerifiedAt: Date,
  role: {
    type: String,
    enum: ["user", "admin"],
    default: "user",
  },
});

module.exports = mongoose.model("User", UserSchema);
