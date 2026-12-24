// Read-only regression check. Run at the project root. Use --build only
// after a successful npm run build, not against a partially compiled dev app.
import { existsSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { join } from "node:path";

const root = fileURLToPath(new URL("..", import.meta.url));
const routes = [
  "/api/health", "/api/admin/operations", "/api/cron/property-alerts", "/api/cron/subscription-reminders",
  "/api/auth/logout",
  "/api/notifications",
  "/api/notifications/unread-count",
  "/api/properties/compare",
  "/api/properties/listing-access",
  "/api/properties/[id]/media",
  "/api/properties/locality-insights",
  "/api/properties/recommended",
  "/api/properties/explore",
  "/api/properties/map",
  "/api/agents/[agentId]",
  "/api/agents/[agentId]/appointments",
  "/api/agents/[agentId]/dashboard",
  "/api/agents/[agentId]/enquiries",
  "/api/agents/[agentId]/leads",
  "/api/agents/[agentId]/properties",
  "/api/agents/[agentId]/stats",
  "/api/shortlists",
  "/api/site-visits",
  "/api/saved-searches",
];

let manifest;
if (process.argv.includes("--build")) {
  try {
    manifest = JSON.parse(readFileSync(join(root, ".next/server/app-paths-manifest.json"), "utf8"));
  } catch {
    console.error("Cannot read the production app manifest. Run npm run build successfully first.");
    process.exit(1);
  }
}
let failures = 0;
for (const route of routes) {
  const source = ["js", "ts", "jsx", "tsx"].some(ext => existsSync(join(root, "src/app", route, `route.${ext}`)));
  const compiled = !manifest || Object.hasOwn(manifest, route + "/route");
  if (!source || !compiled) {
    failures++;
    console.log("MISSING", route, !source ? "(source route)" : "(production manifest)");
  } else {
    console.log("OK     ", route);
  }
}
console.log(`\n${routes.length - failures}/${routes.length} feature routes present.`);
if (failures) process.exitCode = 1;
