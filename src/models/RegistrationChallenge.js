import mongoose from "mongoose";

const schema = new mongoose.Schema({
  _id: String,
  proof: { type: String, required: true },
  expiresAt: { type: Date, required: true },
}, { versionKey: false });
schema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });
export default mongoose.models.RegistrationChallenge || mongoose.model("RegistrationChallenge", schema);
