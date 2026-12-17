import { ACTIVE_ACCOUNT, normalizeEmail, validObjectId } from "./securityRules.js";

const sameId = (a, b) => a != null && b != null && String(a?._id ?? a) === String(b?._id ?? b);

// The viewer's role is the effective, subscription-checked role from getAuthUser.
export function canAccessAgentWorkspace(viewer, profile) {
  return ACTIVE_ACCOUNT(viewer) && !!profile &&
    (viewer.role === "admin" || (viewer.role === "agent" && sameId(viewer._id, profile.user)));
}
export function agentPortfolioFilter(profile) {
  return { $or: [{ agent: profile._id }, { owner: profile.user }] };
}
export function agentIncomingLeadFilter(profile) {
  // Include the agent's existing owner leads from before they subscribed.
  return { $or: [{ agent: profile._id }, { owner: profile.user }] };
}
export function agentInventoryScope(viewer, profile) {
  if (canAccessAgentWorkspace(viewer, profile)) return { filter: agentPortfolioFilter(profile), privateFields: true };
  const visible = { approvalStatus: "approved", listingStatus: "available" };
  // An expired subscriber retains access to their own records only, not other
  // owners' unpublished property data from the former agent workspace.
  if (ACTIVE_ACCOUNT(viewer) && sameId(viewer._id, profile.user)) {
    return { filter: { $or: [{ owner: profile.user }, { agent: profile._id, ...visible }] }, privateFields: false };
  }
  return { filter: { ...agentPortfolioFilter(profile), ...visible }, privateFields: false };
}
export function istMonthBounds(now = new Date()) {
  const offset = 19800000;
  const local = new Date(+now + offset);
  const y = local.getUTCFullYear(), m = local.getUTCMonth();
  const month = n => new Date(Date.UTC(y, n, 1) - offset);
  return { previous: month(m - 1), current: month(m), next: month(m + 1) };
}
export function manualLeadInput(body) {
  if (!body || !validObjectId(body.propertyId)) throw new Error("Select a valid property.");
  const field = (key, max) => {
    const v = body[key];
    if (v === undefined || v === null) return "";
    if (typeof v !== "string" || v.length > max) throw new Error(`Invalid ${key}.`);
    return v.trim();
  };
  const name = field("name", 100);
  const rawEmail = field("email", 254);
  const email = rawEmail ? normalizeEmail(rawEmail) : "";
  const phone = field("phone", 32);
  const message = field("message", 2000);
  if (!name) throw new Error("Enter the client name.");
  if (rawEmail && !email) throw new Error("Enter a valid email address.");
  if (phone && (!/^\+?[\d\s()-]+$/.test(phone) || phone.replace(/\D/g, "").length < 7)) throw new Error("Enter a valid phone number.");
  if (!email && !phone) throw new Error("Enter a phone number or email address.");
  return { propertyId: body.propertyId, name, email: email || undefined, phone: phone || undefined, message };
}
