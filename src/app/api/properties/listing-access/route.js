
import Property from "@/models/Property";
import { json, protectedRoute } from "@/lib/apiProtection";
import { listingAccessFor } from "@/lib/securityRules";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// getAuthUser resolves the effective role, including expired subscriptions.
export const GET = protectedRoute(async (_req, _ctx, user) => {
  const count = await Property.countDocuments({ owner: user._id }).maxTimeMS(8000);
  return json(listingAccessFor(user, count));
});
