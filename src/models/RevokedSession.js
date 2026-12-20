import mongoose from "mongoose";

// A hash of the exact token (not the token itself) supports older JWTs without
// a jti. Only this session is revoked; other signed-in devices remain active.
const schema = new mongoose.Schema({
  _id: String,
  expiresAt: { type: Date, required: true },
}, { versionKey: false });
schema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

export default mongoose.models.RevokedSession || mongoose.model("RevokedSession", schema);
