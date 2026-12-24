import Property from "@/models/Property";
import { protectedRoute, json, readJson, rateLimit } from "@/lib/apiProtection";
import { validObjectId } from "@/lib/securityRules";
import { safeMediaUrl } from "@/lib/propertyDetails";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export const PUT = protectedRoute(async (req, { params }, user) => {
  const { id } = await params;
  if (!validObjectId(id)) return json({ message: "Invalid property ID" }, 400);
  const body = await readJson(req, 16384);
  const fields = ["floorPlanUrl", "videoTourUrl", "virtualTourUrl"];
  const update = {};
  for (const key of fields) {
    if (!Object.hasOwn(body, key)) continue;
    const value = body[key];
    if (typeof value !== "string" || value.length > 2048 || (value.trim() && !safeMediaUrl(value))) {
      return json({ message: key + " must be a valid HTTPS URL" }, 400);
    }
    update[key] = safeMediaUrl(value);
  }
  if (!Object.keys(update).length) return json({ message: "No media fields supplied" }, 400);
  const denied = await rateLimit("property-media-update", user._id, 60);
  if (denied) return denied;
  const access = user.role === "admin" ? { _id: id } :
    user.role === "agent" && user.agentProfileId ?
      { _id: id, $or: [{ owner: user._id }, { agent: user.agentProfileId }] } :
      { _id: id, owner: user._id };
  if (user.role !== "admin") Object.assign(update, { approvalStatus: "pending", rejectionReason: "" });
  const media = await Property.findOneAndUpdate(access, { $set: { ...update, listingVerifiedAt: null }, $inc: { qualityRevision: 1 } }, {
    returnDocument: "after", runValidators: true,
  }).select(fields.join(" ") + " approvalStatus").lean().maxTimeMS(8000);
  return media ? json({ success: true, media }) : json({ message: "Property not found" }, 404);
});
