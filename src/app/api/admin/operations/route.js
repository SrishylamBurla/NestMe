import { protectedRoute, json } from "@/lib/apiProtection";
import connectDB from "@/lib/db";
import { jobSummary } from "@/lib/jobMonitor";
import { enabled } from "@/lib/renewalDeliveryRules";
export const dynamic = "force-dynamic";
export const GET = protectedRoute(async () => {
  const { db } = await connectDB();
  const now = new Date();
  const [summary, lateDeliveries, failedDeliveries, dueAlerts, openReports] =
    await Promise.all([
      jobSummary(db),
      db
        .collection("renewaldeliveries")
        .countDocuments(
          {
            state: { $in: ["queued", "retry", "sending"] },
            dueAt: { $lte: new Date(+now - 3600000) },
          },
          { maxTimeMS: 3000 },
        ),
      db
        .collection("renewaldeliveries")
        .countDocuments(
          { state: "failed", updatedAt: { $gte: new Date(+now - 86400000) } },
          { maxTimeMS: 3000 },
        ),
      db
        .collection("alertprofiles")
        .countDocuments({ nextCheckAt: { $lte: now } }, { maxTimeMS: 3000 }),
      db
        .collection("listingreports")
        .countDocuments({ status: "open" }, { maxTimeMS: 3000 }),
    ]);
  return json({
    ...summary,
    asOf: now,
    lateDeliveries,
    failedDeliveries,
    dueAlerts,
    openReports,
    renewalEmail: enabled("email"),
    renewalPush: enabled("push"),
  });
}, ["admin"]);
