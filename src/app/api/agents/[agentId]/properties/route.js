import Property from "@/models/Property";
import { getAuthUser } from "@/lib/getAuthUser";
import connectDB from "@/lib/db";
import { json, apiFailure } from "@/lib/apiProtection";
import { validObjectId } from "@/lib/securityRules";
import { getAgentProfile } from "@/lib/agentWorkspace";
import { agentInventoryScope } from "@/lib/agentAccessRules";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(req, { params }) {
  try {
    const { agentId } = await params;
    if (!validObjectId(agentId)) return json({ message: "Invalid agent ID" }, 400);
    const viewer = await getAuthUser(req);
    await connectDB();
    const profile = await getAgentProfile(agentId);
    const { filter, privateFields } = agentInventoryScope(viewer, profile);
    const query = Property.find(filter).sort({ createdAt: -1, _id: -1 }).lean().maxTimeMS(8000);
    if (!privateFields) query.select("owner agent title description listingType propertyType approvalStatus listingStatus priceLabel priceValue pricePerSqFt city state address location beds baths areaSqFt furnishing facing images.url floorPlanUrl videoTourUrl virtualTourUrl amenities viewsCount createdAt updatedAt");
    return json({ properties: await query });
  } catch (error) { return apiFailure(error); }
}
