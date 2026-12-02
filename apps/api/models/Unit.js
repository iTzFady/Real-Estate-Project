const mongoose = require("mongoose");
const { Schema } = mongoose;

const UnitSchema = new Schema(
  {
    title: { type: String, required: true },
    description: { type: String, required: true },
    project: { type: Schema.Types.ObjectId, ref: "Project", required: true },
    developer: { type: Schema.Types.ObjectId, ref: "Developer", required: true },
    zone: { type: Schema.Types.ObjectId, ref: "Zone", required: true },
    price: {
      type: Number,
      required: true,
      min: Number.MIN_VALUE,
      max: Number.MAX_SAFE_INTEGER,
      validate: Number.isFinite,
    },
    currency: {
      type: String,
      enum: ["USD", "EGP", "EUR", "GBP", "SAR", "AED"],
      default: "USD",
      required: true,
    },
    image: { type: String, required: true },
    location: {
      type: { type: String, enum: ["Point"], default: "Point" },
      coordinates: {
        type: [Number],
        required: true,
        validate: {
          validator: (c) =>
            c.length === 2 &&
            c.every(Number.isFinite) &&
            Math.abs(c[0]) <= 180 &&
            Math.abs(c[1]) <= 90,
          message: "Invalid coordinates",
        },
      },
    },
  },
  { timestamps: true },
);

UnitSchema.index({ location: "2dsphere" });
UnitSchema.index({ project: 1 });
UnitSchema.index({ developer: 1 });
UnitSchema.index({ zone: 1 });

module.exports = mongoose.model("Unit", UnitSchema);
