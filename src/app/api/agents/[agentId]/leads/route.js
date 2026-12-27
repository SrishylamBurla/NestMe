import Lead from "@/models/Lead";
import { protectedRoute, json, readJson, rateLimit, ApiError } from "@/lib/apiProtection";
import { validObjectId } from "@/lib/securityRules";
import { requireAgentWorkspace } from "@/lib/agentWorkspace";
import { agentIncomingLeadFilter } from "@/lib/agentAccessRules";
import { reminderForSchedule } from "@/lib/leadReminderRules";
import { followChange, visiblePlan, followRevisionFilter } from "@/lib/leadFollow";
import { submitLead } from "@/lib/leadSubmission";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export const GET = protectedRoute(async (_req, { params }, user) => {
  const profile = await requireAgentWorkspace(user, (await params).agentId);
  const leads = await Lead.find(agentIncomingLeadFilter(profile)).select("+plan")
    .populate("user", "name email phone")
    .populate("property", "title priceLabel priceValue city images")
    .populate({ path: "agent", populate: { path: "user", select: "name" } })
    .sort({ createdAt: -1, _id: -1 }).lean().maxTimeMS(8000);
  return json({ leads: leads.map(lead => ({ ...lead, plan: visiblePlan(lead.plan) })) });
}, ["agent", "admin"]);

// Preserve the existing mobile/public authenticated property-enquiry contract.
export const POST = protectedRoute(async (req, { params }, user) => {
  const { agentId } = await params;
  if (!validObjectId(agentId)) return json({ message: "Invalid agent ID" }, 400);
  return json({ lead: await submitLead(req, user, agentId) }, 201);
});

// Shared web/mobile follow-up mutation; identity and lead scope are server-derived.
export const PATCH = protectedRoute(async (req, { params }, user) => {
  const profile = await requireAgentWorkspace(user, (await params).agentId);
  const body = await readJson(req);
  if (!validObjectId(body.leadId)) throw new ApiError("Invalid lead ID.");
  const denied = await rateLimit("lead-follow", user._id, 120);
  if (denied) return denied;
  const scope = { _id: body.leadId, ...agentIncomingLeadFilter(profile) };
  const lead = await Lead.findOne(scope).select("+plan").lean().maxTimeMS(8000);
  if (!lead) throw new ApiError("Lead not found.", 404);
  const next = followChange(lead, body);
  if (body.action === "schedule") next.plan.reminder = reminderForSchedule(profile, next.plan.revision);
  if (next.unchanged) return json({ lead: { _id: lead._id, status: lead.status, plan: next.plan } });
  const result = await Lead.findOneAndUpdate(
    { ...scope, status: lead.status, $and: [followRevisionFilter(body.revision)] },
    { $set: { status: next.status, plan: next.plan } },
    { new: true, runValidators: true },
  ).select("_id status +plan").lean().maxTimeMS(8000);
  if (!result) throw new ApiError("The lead has changed. Refresh and try again.", 409);
  return json({ lead: { _id: result._id, status: result.status, plan: visiblePlan(result.plan) } });
}, ["agent", "admin"]);
