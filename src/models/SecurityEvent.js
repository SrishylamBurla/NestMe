import mongoose from "mongoose";
const schema = new mongoose.Schema({
  _id: String, user: { type: mongoose.Schema.Types.ObjectId, required: true },
  kind: { type: String, required: true }, method: String, device: String,
  deviceKey: String, version: Number, detail: String,
  createdAt: { type: Date, default: Date.now }, lastSeen: Date, endedAt: Date,
  until: Date, expiresAt: { type: Date, required: true }
}, { versionKey: false });
schema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });
schema.index({ user: 1, kind: 1, createdAt: -1 });
schema.index({ user: 1, deviceKey: 1 });
export default mongoose.models.SecurityEvent || mongoose.model("SecurityEvent",schema);
