const mongoose = require("mongoose");
const { Schema } = mongoose;

const ProjectSchema = new Schema(
  {
    name: { type: String, required: true },
    description: { type: String, required: true },
    image: { type: String, required: true },
    developer: {
      type: Schema.Types.ObjectId,
      ref: "Developer",
      required: true,
    },
    zone: {
      type: Schema.Types.ObjectId,
      ref: "Zone",
      required: true,
    },
  },
  { timestamps: true, toJSON: { virtuals: true }, toObject: { virtuals: true } }
);

ProjectSchema.virtual("units", {
  ref: "Unit",
  localField: "_id",
  foreignField: "project",
});

ProjectSchema.virtual("unitCount", {
  ref: "Unit",
  localField: "_id",
  foreignField: "project",
  count: true,
});

ProjectSchema.virtual("startingPrice").get(function () {
  if (!this.units || this.units.length === 0) return null;

  const prices = this.units.map((u) => u.price);
  return Math.min(...prices);
});

module.exports = mongoose.model("Project", ProjectSchema);
