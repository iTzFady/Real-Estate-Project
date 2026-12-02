const mongoose = require("mongoose");
const { Schema } = mongoose;
const DeveloperSchema = new Schema(
  {
    name: { type: String, required: true },
    description: { type: String, required: true },
    logo: { type: String, required: true },
  },
  { timestamps: true, toJSON: { virtuals: true }, toObject: { virtuals: true } },
);

DeveloperSchema.virtual("projectCount", {
  ref: "Project",
  localField: "_id",
  foreignField: "developer",
  count: true,
});

DeveloperSchema.virtual("projects", {
  ref: "Project",
  localField: "_id",
  foreignField: "developer",
});

module.exports = mongoose.model("Developer", DeveloperSchema);
