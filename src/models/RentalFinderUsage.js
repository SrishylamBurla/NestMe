import mongoose from "mongoose";

const usageSchema = new mongoose.Schema({
  _id: { type: String },
  count: { type: Number, default: 0 },
  expiresAt: { type: Date, required: true },
}, { versionKey: false });
usageSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

export default mongoose.models.RentalFinderUsage || mongoose.model("RentalFinderUsage", usageSchema);
