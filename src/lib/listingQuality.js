import {checks,accurate} from "./propertyChecks.js";
import {isValidLocation} from "./propertyValidation.js";
export const REPORT_REASONS = [
  "Unavailable",
  "Incorrect price",
  "Misleading details",
  "Wrong location",
  "Duplicate",
  "Suspected fraud",
];
export const FRESH_DAYS = 30;
export function isPublicListing(p) {
  return p?.approvalStatus === "approved" && p.listingStatus === "available";
}
export function isDue(p, now = Date.now()) {
  const date = Date.parse(p.availabilityConfirmedAt || p.createdAt);
  return (
    isPublicListing(p) &&
    (!Number.isFinite(date) ||
      date > now ||
      now - date >= FRESH_DAYS * 86400000)
  );
}
export function assessListing(p) {
  const issues = [];
  let score = 100;
  function check(ok, weight, message) {
    if (!ok) {
      score -= weight;
      issues.push(message);
    }
  }
  const price = accurate(p);
  const flags=checks(p);
  const pin = isValidLocation(p.location);
  const address = [p.city, p.state, p.address].every((v) => v?.trim());
  const photos = new Set(
    (Array.isArray(p.images)?p.images:[])
      .map((img) => img?.url)
      .filter((url) => /^https:\/\/.+/i.test(url)),
  ).size;
  check(price, 20, "Check the asking price and label");
  check(pin, 20, "Set a valid map pin");
  check(address, 10, "Complete the address");
  check(photos, 15, "Add a property photo");
  check(photos >= 3, 5, "Use at least three different photos");
  check(
    p.description?.trim().length >= 80,
    15,
    "Write at least 80 characters of description",
  );
  check(Number(p.areaSqFt) > 0, 10, "Enter the area in square feet");
  check(
    p.amenities?.some((a) => a?.trim()) || p.propertyType === "plot",
    5,
    "List applicable amenities",
  );
  return {
    score:Math.max(0,score-flags.filter(f=>f.kind==="purpose").length*10),
    issues:[...issues,...flags.filter(f=>f.kind!=="price"&&(f.kind!=="pin"||pin)&&(f.kind!=="photo"||photos)).map(f=>f.message)],
    canVerify: Boolean(isPublicListing(p) && !flags.some(f=>f.blocking) && price && pin && address && photos),
  };
}
export function reportInput(body) {
  if (!REPORT_REASONS.includes(body?.reason)) return null;
  const detail = body.detail ?? "";
  if (typeof detail !== "string" || detail.length > 500) return null;
  return { reason: body.reason, detail: detail.trim() };
}
export function hasDuplicateKey(p) {
  if (
    !p.address?.trim() ||
    !p.city?.trim() ||
    !p.state?.trim() ||
    !(p.areaSqFt > 0)
  )
    return false;
  return true;
}
export function revisionFilter(revision) {
  if (!Number.isSafeInteger(revision) || revision < 0)
    throw new Error("Invalid revision");
  return revision
    ? { qualityRevision: revision }
    : {
        $or: [{ qualityRevision: 0 }, { qualityRevision: { $exists: false } }],
      };
}
