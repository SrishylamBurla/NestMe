import connectDB from "./db.js";
import RevokedSession from "../models/RevokedSession.js";
import { digest } from "./securityRules.js";

export const sessionKey = token => digest(token);
export async function isSessionRevoked(token) {
  await connectDB();
  return !!await RevokedSession.exists({ _id: sessionKey(token) });
}

export async function revokeSession(token, claims) {
  if (!claims || !Number.isSafeInteger(claims.exp) || claims.exp * 1000 <= Date.now()) return;
  await connectDB();
  const key = sessionKey(token);
  try {
    await RevokedSession.updateOne({ _id: key }, { $setOnInsert: { expiresAt: new Date(claims.exp * 1000) } }, { upsert: true });
  } catch (error) {
    if (error.code !== 11000) throw error; // concurrent duplicate logout is safe
  }
}
