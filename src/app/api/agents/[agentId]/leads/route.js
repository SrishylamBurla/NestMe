import Lead from "@/models/Lead";
import { protectedRoute, json } from "@/lib/apiProtection";
import { validObjectId } from "@/lib/securityRules";
import { requireAgentWorkspace } from "@/lib/agentWorkspace";
import { agentIncomingLeadFilter } from "@/lib/agentAccessRules";
import { submitLead } from "@/lib/leadSubmission";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export const GET = protectedRoute(async (_req, { params }, user) => {
  const profile = await requireAgentWorkspace(user, (await params).agentId);
  const leads = await Lead.find(agentIncomingLeadFilter(profile))
    .populate("user", "name email phone")
    .populate("property", "title priceLabel priceValue city images")
    .populate({ path: "agent", populate: { path: "user", select: "name" } })
    .sort({ createdAt: -1, _id: -1 }).lean().maxTimeMS(8000);
  return json({ leads });
}, ["agent", "admin"]);

// Preserve the existing mobile/public authenticated property-enquiry contract.
export const POST = protectedRoute(async (req, { params }, user) => {
  const { agentId } = await params;
  if (!validObjectId(agentId)) return json({ message: "Invalid agent ID" }, 400);
  return json({ lead: await submitLead(req, user, agentId) }, 201);
});
