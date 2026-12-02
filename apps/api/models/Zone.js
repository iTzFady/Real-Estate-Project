const mongoose = require("mongoose");
const { Schema } = mongoose;

const ZoneSchema = new Schema(
  {
    name: { type: String, required: true },
    image: { type: String, required: true },
    description: { type: String, required: true },

    city: String,
    region: String,
  },
  { timestamps: true, toJSON: { virtuals: true }, toObject: { virtuals: true } },
);

ZoneSchema.virtual("projectCount", {
  ref: "Project",
  localField: "_id",
  foreignField: "zone",
  count: true,
});

ZoneSchema.virtual("unitCount", {
  ref: "Unit",
  localField: "_id",
  foreignField: "zone",
  count: true,
});

module.exports = mongoose.model("Zone", ZoneSchema);
