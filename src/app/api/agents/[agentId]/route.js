import AgentProfile from "@/models/AgentProfile";
import connectDB from "@/lib/db";
import "@/models/User";
import { apiFailure, json, protectedRoute, readJson } from "@/lib/apiProtection";
import { validObjectId } from "@/lib/securityRules";
import { requireAgentWorkspace, createManualAgentLead } from "@/lib/agentWorkspace";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// Public profile fields only. Never expose the user's account credentials or
// personal email/phone. AgentProfile.phone is the existing public business phone.
export async function GET(_req, { params }) {
  try {
    const { agentId } = await params;
    if (!validObjectId(agentId)) return json({ message: "Invalid agent ID" }, 400);
    await connectDB();
    const agent = await AgentProfile.findById(agentId)
      .select("user designation city phone bio specializations experienceYears rating dealsClosed verified totalListings createdAt updatedAt")
      .populate("user", "name avatar").lean().maxTimeMS(8000);
    return agent ? json({ agent }) : json({ message: "Agent not found" }, 404);
  } catch (error) { return apiFailure(error); }
}

// Manually record a client lead; public property enquiries use the separate
// /leads POST below. The agent and property owner are resolved server-side.
export const POST = protectedRoute(async (req, { params }, user) => {
  const { agentId } = await params;
  const profile = await requireAgentWorkspace(user, agentId);
  const lead = await createManualAgentLead(user, profile, await readJson(req));
  return json({ success: true, lead }, 201);
}, ["agent"]);
