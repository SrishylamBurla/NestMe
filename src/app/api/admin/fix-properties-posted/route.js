import { protectedRoute, json, rateLimit } from "@/lib/apiProtection";
import User from "@/models/User";
import Property from "@/models/Property";

export function GET() {
  return json({ message: "Use POST for this maintenance operation" }, 405, { Allow: "POST" });
}

export const POST = protectedRoute(async (_req, _ctx, admin) => {
  const denied = await rateLimit("admin-property-count-repair", admin._id, 1);
  if (denied) return denied;
  for await (const user of User.find().select("_id").lean().cursor()) {
    const count = await Property.countDocuments({ owner: user._id }).maxTimeMS(8000);
    await User.updateOne({ _id: user._id }, { $set: { propertiesPosted: count } });
  }
  return json({ success: true, message: "propertiesPosted updated successfully." });
}, ["admin"]);
