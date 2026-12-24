import { observedJob } from "@/lib/jobMonitor";
import { alertBatch } from "@/lib/operations";
import { timingSafeEqual } from "node:crypto";
import connectDB from "@/lib/db";
import { checkVisitReminders } from "@/lib/siteVisitApi";
import { checkAlerts } from "@/lib/propertyAlerts";
import { response } from "@/lib/savedSearchApi";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;
export async function GET(req) {
  const secret = process.env.CRON_SECRET;
  const token = req.headers.get("authorization") || "";
  if (!secret || secret.trim().length < 24)
    return response({ message: "Scheduler not configured" }, 503);
  const expected = Buffer.from(`Bearer ${secret}`),
    supplied = Buffer.from(token);
  if (
    expected.length !== supplied.length ||
    !timingSafeEqual(expected, supplied)
  )
    return response({ message: "Unauthorized" }, 401);
  try {
    const start = Date.now();
    const { db } = await connectDB();
    const result = await observedJob(db, "property-alerts", async () => {
      const visitReminders = await checkVisitReminders(
        new Date(),
        start + 12000,
      );
      const alerts = await alertBatch(checkAlerts, start + 23000);
      return { ...alerts, visitReminders };
    });
    return response(result, result.visitReminders.failed ? 503 : 200);
  } catch (e) {
    console.error("PROPERTY ALERT CRON:", e.name);
    return response({ message: "Alert check failed" }, 500);
  }
}
