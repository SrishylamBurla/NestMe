import { normalizeEmail, verifiedPhone } from "./securityRules.js";
import { ApiError } from "./requestSecurity.js";

export function signInMethods(user) {
  return {
    password: Boolean(user.password && user.email && (user.isVerified || user.googleId)),
    google: Boolean(user.googleId && user.email),
    phone: Boolean(user.phone && (user.phoneVerifiedAt || user.loginProvider === "phone")),
  };
}

// Only call after Admin SDK verification, including revocation checks.
export function freshIdentity(claims, provider, now = Date.now() / 1000) {
  const time = claims?.auth_time;
  if (!Number.isSafeInteger(time) || now - time > 300 || time > now + 30) {
    throw new ApiError("Verification expired. Start again.", 401);
  }
  const source = claims.firebase?.sign_in_provider;
  if (provider === "google" && source === "google.com") {
    const ids = claims.firebase.identities?.["google.com"];
    const email = normalizeEmail(claims.email);
    if (email && claims.email_verified === true && Array.isArray(ids) && ids.length === 1 &&
        typeof ids[0] === "string" && ids[0].trim()) return { googleId: ids[0], email };
  }
  if (provider === "phone" && source === "phone") {
    const phone = verifiedPhone(claims.phone_number);
    if (phone) return { phone };
  }
  throw new ApiError("Verify the requested sign-in method again.", 401);
}

export function confirmExisting(user, provider, claims) {
  const identity = freshIdentity(claims, provider);
  const matches = provider === "google"
    ? identity.googleId === user.googleId && identity.email === normalizeEmail(user.email)
    : identity.phone === user.phone;
  if (!matches || !signInMethods(user)[provider]) throw new ApiError("Use your existing sign-in method.", 401);
}

export function linkPlan(user, provider, claims) {
  const identity = freshIdentity(claims, provider);
  if (user.password && !signInMethods(user).password) throw new ApiError("Complete email recovery first.", 403);
  if (provider === "google") {
    if (user.googleId) throw new ApiError("Google is already linked.", 409);
    if (user.email && (!user.isVerified || normalizeEmail(user.email) !== identity.email))
      throw new ApiError("Choose the Google account matching your verified NestMe email.", 409);
    if (!user.email && (!signInMethods(user).phone || !identity.email.endsWith("@gmail.com")))
      throw new ApiError("A phone-only account requires a verified Gmail address for this step.", 409);
    return { fields: { ...identity, isVerified: true }, conflict: { $or: [{ googleId: identity.googleId }, { email: identity.email }] } };
  }
  if (signInMethods(user).phone || (user.phone && user.phone !== identity.phone))
    throw new ApiError("This account already has a number. Contact support to change it.", 409);
  return { fields: { ...identity, phoneVerifiedAt: new Date() }, conflict: identity };
}

export function unchangedAccount(user) {
  const version = user.sessionVersion ?? 0;
  return {
    _id: user._id, password: user.password ?? null, googleId: user.googleId ?? null,
    email: user.email ?? null, phone: user.phone ?? { $exists: false },
    phoneVerifiedAt: user.phoneVerifiedAt ?? null,
    accountStatus: { $in: ["active", null] },
    sessionVersion: version === 0 ? { $in: [0, null] } : version,
  };
}
