import Lead from "@/models/Lead";
import { protectedRoute, json } from "@/lib/apiProtection";
import { requireAgentWorkspace } from "@/lib/agentWorkspace";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export const GET = protectedRoute(async (_req, { params }, user) => {
  const profile = await requireAgentWorkspace(user, (await params).agentId);
  const enquiries = await Lead.find({ user: profile.user })
    .populate("property", "title images")
    .populate({ path: "agent", populate: { path: "user", select: "name" } })
    .sort({ createdAt: -1, _id: -1 }).lean().maxTimeMS(8000);
  return json({ enquiries });
}, ["agent", "admin"]);
