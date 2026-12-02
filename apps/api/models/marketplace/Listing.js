const mongoose = require("mongoose");
const schema = new mongoose.Schema(
  {
    showcaseSession: { type: mongoose.Schema.Types.ObjectId, default: null, index: true },
    agency: { type: mongoose.Schema.Types.ObjectId, ref: "Agency", required: true },
    reference: { type: String, required: true },
    title: { type: String, required: true },
    description: { type: String, required: true },
    country: { type: String, required: true },
    city: { type: String, required: true },
    address: { type: String, required: true },
    propertyType: {
      type: String,
      enum: ["apartment", "house", "land", "commercial"],
      required: true,
    },
    offerType: { type: String, enum: ["sale", "rent"], required: true },
    price: { type: Number, required: true },
    currency: { type: String, required: true },
    area: { type: Number, required: true },
    areaUnit: { type: String, enum: ["sqm", "sqft"], required: true },
    bedrooms: Number,
    bathrooms: Number,
    rentPeriod: { type: String, enum: ["day", "week", "month", "year"] },
    images: { type: [String], default: [] },
    status: { type: String, enum: ["draft", "published", "withdrawn", "closed"], default: "draft" },
    marketingAuthorized: { type: Boolean, default: false },
    version: { type: Number, default: 0 },
    publishedAt: Date,
  },
  { timestamps: true },
);
schema.index({ agency: 1, reference: 1 }, { unique: true });
schema.index({ agency: 1, updatedAt: -1, _id: -1 });
schema.index({ status: 1, country: 1, offerType: 1, createdAt: -1, _id: -1 });
module.exports = mongoose.model("Listing", schema);
