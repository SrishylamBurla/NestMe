export const dynamic = "force-dynamic";

// Liveness only. Public uptime probes must never trigger database work.
export function GET() {
  return Response.json(
    { status: "ok" },
    { headers: { "Cache-Control": "no-store", "X-Robots-Tag": "noindex" } },
  );
}
