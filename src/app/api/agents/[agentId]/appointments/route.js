import { protectedRoute, json } from "@/lib/apiProtection";
import { requireAgentWorkspace, scheduledAgentAppointments } from "@/lib/agentWorkspace";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export const GET = protectedRoute(async (_req, { params }, user) => {
  const profile = await requireAgentWorkspace(user, (await params).agentId);
  return json({ appointments: await scheduledAgentAppointments(profile) });
}, ["agent", "admin"]);
