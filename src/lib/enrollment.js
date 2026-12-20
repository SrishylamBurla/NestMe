import { createHmac, randomBytes, randomInt } from "node:crypto";
import { digest } from "./securityRules.js";

export function needsEmailRecovery(user) {
  return Boolean(user?.email && user.password && !user.isVerified && !user.googleId);
}

export function registrationProof(email, challengeId, code, secret = process.env.JWT_SECRET) {
  if (!secret || secret.length < 32) throw new Error("Configure a strong JWT_SECRET before enrollment");
  return createHmac("sha256", secret).update(JSON.stringify(["signup-v1", email, challengeId, code])).digest("hex");
}

export function issueChallenge(email, now = Date.now(), secret) {
  const challengeId = randomBytes(24).toString("hex");
  const code = String(randomInt(100000, 1000000));
  const record = {
    proof: registrationProof(email, challengeId, code, secret),
    expiresAt: new Date(now + 600000),
  };
  return { key: digest(email), challengeId, code, record };
}

export function challengeFilter(email, challengeId, code, now = Date.now(), secret) {
  if (typeof challengeId !== "string" || !/^[a-f0-9]{48}$/.test(challengeId) ||
      typeof code !== "string" || !/^\d{6}$/.test(code)) return null;
  return { _id: digest(email), proof: registrationProof(email, challengeId, code, secret), expiresAt: { $gt: new Date(now) } };
}

export const clearRecovery = {
  emailVerificationOTP: 1, emailVerificationExpiry: 1, resetToken: 1, resetTokenExpiry: 1,
};

export function eligibleFirstAdmin(user) {
  return Boolean(user && user.role === "user" && user.accountStatus === "active" &&
    user.email && user.isVerified === true && !user.agentProfileId && !user.subscriptionId);
}
