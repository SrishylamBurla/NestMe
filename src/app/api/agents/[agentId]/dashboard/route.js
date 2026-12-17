import { protectedRoute, json } from "@/lib/apiProtection";
import { requireAgentWorkspace, agentWorkspaceStats, scheduledAgentAppointments } from "@/lib/agentWorkspace";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// The old route file was empty. This additive summary provides real counts
// for the authenticated agent workspace, with no client-supplied owner scope.
export const GET = protectedRoute(async (_req, { params }, user) => {
  const profile = await requireAgentWorkspace(user, (await params).agentId);
  const [stats, appointments] = await Promise.all([
    agentWorkspaceStats(profile), scheduledAgentAppointments(profile),
  ]);
  return json({ agentId: profile._id, ...stats, appointments });
}, ["agent", "admin"]);
