const destinations = new Set([
  "/my-properties", "/my-leads", "/my-enquiries", "/site-visits", "/subscribe",
  "/support", "/saved", "/saved-searches", "/admin/properties", "/admin/pending-properties",
  "/explore", "/shortlists", "/me",
]);
const detail = /^\/(?:properties\/[a-f\d]{24}|agents\/[a-f\d]{24}\/(?:dashboard|leads|properties|enquiries)|admin\/properties\/[a-f\d]{24})$/i;

export function notificationDestination({ link, type, entityId }) {
  if (typeof link === "string" && (destinations.has(link) || detail.test(link))) return link;
  if (type === "lead-received") return "/my-leads";
  if (type === "property-approved" && typeof entityId === "string" && /^[a-f\d]{24}$/i.test(entityId))
    return "/properties/" + entityId;
  if (["property-created","property-rejected","property-pending"].includes(type)) return "/my-properties";
  return null;
}
