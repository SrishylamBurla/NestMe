import Lead from "@/models/Lead";
import Property from "@/models/Property";
import AgentProfile from "@/models/AgentProfile";
import { protectedRoute, json, readJson, ApiError, rateLimit } from "@/lib/apiProtection";
import { validObjectId } from "@/lib/securityRules";
import { followChange, visiblePlan, followRevisionFilter, leadStatuses } from "@/lib/leadFollow";

export const PUT = protectedRoute(async (req, { params }, user) => {
  const { leadId } = await params;
  const { status } = await readJson(req);
  if (!validObjectId(leadId)) throw new ApiError("Invalid lead id.");
  if (!leadStatuses.includes(status)) throw new ApiError("Invalid lead status.");
  const denied = await rateLimit("lead-status", user._id, 120);
  if (denied) return denied;
  const lead = await Lead.findById(leadId).select("+plan").lean();
  if (!lead) throw new ApiError("Lead not found", 404);
  // Preserve existing property-owner access; active agents may also manage assigned leads.
  const isOwner = lead.property && await Property.exists({ _id: lead.property, owner: user._id });
  const isAgent = user.role === "agent" && lead.agent &&
    await AgentProfile.exists({ _id: lead.agent, user: user._id });
  if (!isOwner && !isAgent) throw new ApiError("Unauthorized", 403);
  const revision = visiblePlan(lead.plan).revision;
  const next = followChange(lead, { action: "status", status, previousStatus: lead.status, revision });
  if (next.unchanged) {
    const { plan: _privatePlan, ...publicLead } = lead;
    return json({ message: "Status updated", lead: publicLead });
  }
  const updated = await Lead.findOneAndUpdate(
    { _id: leadId, status: lead.status, $and: [followRevisionFilter(revision)] },
    { $set: { status: next.status, plan: next.plan } },
    { new: true, runValidators: true },
  ).select("-plan").lean();
  if (!updated) throw new ApiError("The lead has changed. Refresh and try again.", 409);
  return json({ message: "Status updated", lead: updated });
});
