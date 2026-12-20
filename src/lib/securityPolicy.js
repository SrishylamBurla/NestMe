import { TOTP } from "otpauth";
import { digest } from "./securityRules.js";

export function adminKey(id) {
  const secret = process.env["NESTME_TOTP_" + String(id).toUpperCase()];
  return /^[A-Z2-7]{32}$/.test(secret || "") ? secret : null;
}

export function factorVersion(id) {
  const key = adminKey(id);
  return key ? digest("nestme-factor:" + key) : null;
}

export function acceptedStep(secret, code, timestamp = Date.now()) {
  if (!secret || typeof code !== "string" || !/^\d{6}$/.test(code)) return null;
  const otp = new TOTP({ secret, period: 30, digits: 6, algorithm: "SHA1" });
  const delta = otp.validate({ token: code, timestamp, window: 1 });
  return delta === null ? null : Math.floor(timestamp / 30000) + delta;
}

export function deviceLabel(agent = "") {
  const ua = agent.slice(0,512);
  const os = /Android/i.test(ua) ? "Android" : /iPhone|iPad/i.test(ua) ? "iOS" :
    /Windows/i.test(ua) ? "Windows" : /Macintosh/i.test(ua) ? "macOS" : /Linux/i.test(ua) ? "Linux" : "Other device";
  const browser = /Edg/i.test(ua) ? "Edge" : /Firefox|FxiOS/i.test(ua) ? "Firefox" :
    /Chrome|CriOS/i.test(ua) ? "Chrome" : /Safari/i.test(ua) ? "Safari" : "App";
  return browser + " · " + os;
}

export function activeFilter(user, now = new Date()) {
  return { user: user._id, kind: "session", version: user.sessionVersion || 0, endedAt: null, until: { $gt: now } };
}

export function auditPath(path) {
  return path.replace(/\b[\da-f]{24}\b/gi,":id").slice(0,150);
}
