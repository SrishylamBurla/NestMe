import mongoose from "mongoose";
import { REPORT_REASONS } from "../lib/listingQuality.js";
const ref = mongoose.Schema.Types.ObjectId;
const schema = new mongoose.Schema(
  {
    property: { type: ref, ref: "Property", required: true },
    reporter: { type: ref, ref: "User", required: true },
    reason: { type: String, enum: REPORT_REASONS, required: true },
    detail: { type: String, maxlength: 500 },
    status: {
      type: String,
      enum: ["open", "resolved", "dismissed"],
      default: "open",
    },
    reviewedBy: { type: ref, ref: "User" },
    reviewedAt: Date,
  },
  { timestamps: true },
);
schema.index(
  { property: 1, reporter: 1 },
  { unique: true, partialFilterExpression: { status: "open" } },
);
schema.index({ status: 1, _id: -1 });
export default mongoose.models.ListingReport ||
  mongoose.model("ListingReport", schema);
