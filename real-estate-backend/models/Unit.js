const mongoose = require("mongoose");
const { Schema } = mongoose;

const UnitSchema = new Schema(
  {
    title: { type: String, required: true },
    description: { type: String, required: true },
    project: { type: Schema.Types.ObjectId, ref: "Project" },
    developer: { type: Schema.Types.ObjectId, ref: "Developer" },
    zone: { type: Schema.Types.ObjectId, ref: "Zone" },
    price: Number,
    image: String,
    location: {
      type: { type: String, enum: ["Point"], default: "Point" },
      coordinates: { type: [Number], required: true },
    },
  },
  { timestamps: true }
);

UnitSchema.index({ location: "2dsphere" });

module.exports = mongoose.model("Unit", UnitSchema);
