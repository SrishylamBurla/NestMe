import { protectedRoute, json } from "@/lib/apiProtection";
import { requireAgentWorkspace, agentWorkspaceStats } from "@/lib/agentWorkspace";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export const GET = protectedRoute(async (_req, { params }, user) => {
  const profile = await requireAgentWorkspace(user, (await params).agentId);
  return json(await agentWorkspaceStats(profile));
}, ["agent", "admin"]);
