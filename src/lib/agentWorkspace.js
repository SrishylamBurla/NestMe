import mongoose from "mongoose";
import AgentProfile from "@/models/AgentProfile";
import Property from "@/models/Property";
import Lead from "@/models/Lead";
import Appointment from "@/models/Appointments";
import "@/models/User";
import { ApiError, rateLimit } from "@/lib/apiProtection";
import { validObjectId } from "@/lib/securityRules";
import { agentPortfolioFilter, agentIncomingLeadFilter, canAccessAgentWorkspace, istMonthBounds, manualLeadInput } from "@/lib/agentAccessRules";

export async function getAgentProfile(agentId) {
  if (!validObjectId(agentId)) throw new ApiError("Invalid agent ID", 400);
  const profile = await AgentProfile.findById(agentId).select("_id user").lean().maxTimeMS(8000);
  if (!profile) throw new ApiError("Agent not found", 404);
  return profile;
}
export async function requireAgentWorkspace(user, agentId) {
  if (!["agent", "admin"].includes(user.role)) throw new ApiError("Forbidden", 403);
  const profile = await getAgentProfile(agentId);
  if (!canAccessAgentWorkspace(user, profile)) throw new ApiError("Forbidden", 403);
  return profile;
}
export async function agentWorkspaceStats(profile, now = new Date()) {
  const portfolio = agentPortfolioFilter(profile);
  const incoming = agentIncomingLeadFilter(profile);
  const { previous, current, next } = istMonthBounds(now);
  const [propertyGroups, leadGroups, topProperty] = await Promise.all([
    Property.aggregate([
      { $match: portfolio },
      { $group: {
        _id: null,
        propertiesCount: { $sum: 1 },
        viewsCount: { $sum: { $ifNull: ["$viewsCount", 0] } },
        activeListings: { $sum: { $cond: [{ $and: [{ $eq: ["$approvalStatus", "approved"] }, { $eq: ["$listingStatus", "available"] }] }, 1, 0] } },
        pendingListings: { $sum: { $cond: [{ $eq: ["$approvalStatus", "pending"] }, 1, 0] } },
        closedListings: { $sum: { $cond: [{ $in: ["$listingStatus", ["sold", "rented"]] }, 1, 0] } },
      } },
    ]).option({ maxTimeMS: 8000 }),
    Lead.aggregate([
      { $match: incoming },
      { $group: {
        _id: null,
        leadsCount: { $sum: 1 },
        newLeads: { $sum: { $cond: [{ $eq: ["$status", "new"] }, 1, 0] } },
        leadsThisMonth: { $sum: { $cond: [{ $and: [{ $gte: ["$createdAt", current] }, { $lt: ["$createdAt", next] }] }, 1, 0] } },
        leadsLastMonth: { $sum: { $cond: [{ $and: [{ $gte: ["$createdAt", previous] }, { $lt: ["$createdAt", current] }] }, 1, 0] } },
      } },
    ]).option({ maxTimeMS: 8000 }),
    Property.findOne(portfolio).sort({ viewsCount: -1, _id: -1 })
      .select("title priceValue viewsCount images").lean().maxTimeMS(8000),
  ]);
  const p = propertyGroups[0] || {};
  const l = leadGroups[0] || {};
  return {
    propertiesCount: p.propertiesCount || 0,
    leadsCount: l.leadsCount || 0,
    viewsCount: p.viewsCount || 0,
    // Keep both names used by existing web screens and older clients.
    totalProperties: p.propertiesCount || 0,
    totalLeads: l.leadsCount || 0,
    activeListings: p.activeListings || 0,
    pendingListings: p.pendingListings || 0,
    closedListings: p.closedListings || 0,
    newLeads: l.newLeads || 0,
    growth: { leadsThisMonth: l.leadsThisMonth || 0, leadsLastMonth: l.leadsLastMonth || 0 },
    topProperty: topProperty || null,
  };
}
export function scheduledAgentAppointments(profile) {
  return Appointment.find({ agent: profile._id, status: "scheduled" })
    .populate("lead", "name phone")
    .populate("property", "title city")
    .sort({ date: 1, _id: 1 }).limit(5).lean().maxTimeMS(8000);
}

export async function createManualAgentLead(user, profile, body) {
  if (user.role !== "agent" || !canAccessAgentWorkspace(user, profile)) throw new ApiError("Forbidden", 403);
  let fields;
  try { fields = manualLeadInput(body); } catch (error) { throw new ApiError(error.message); }
  const denied = await rateLimit("agent-manual-lead", user._id, 60);
  if (denied) throw new ApiError("Too many lead requests. Please try again later.", 429);
  const session = await mongoose.startSession();
  let lead;
  try {
    await session.withTransaction(async () => {
      const property = await Property.findOne({ _id: fields.propertyId, ...agentPortfolioFilter(profile) }).select("_id owner").session(session);
      if (!property) throw new ApiError("Property not found or unavailable to this agent", 404);
      [lead] = await Lead.create([{
        property: property._id, owner: property.owner, agent: profile._id,
        name: fields.name, email: fields.email, phone: fields.phone, message: fields.message, status: "new",
      }], { session });
      await Property.updateOne({ _id: property._id }, { $inc: { leadsCount: 1 } }, { session });
    });
    return lead;
  } finally { await session.endSession(); }
}
