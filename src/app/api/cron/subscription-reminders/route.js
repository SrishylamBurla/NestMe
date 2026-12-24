import { observedJob } from "@/lib/jobMonitor";
import { drainDeliveries } from "@/lib/renewalDelivery";
import { timingSafeEqual } from "node:crypto";
import connectDB from "@/lib/db";
import { checkSubscriptions } from "@/lib/subscriptionReminders";
import { json } from "@/lib/apiProtection";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

export async function GET(req) {
  const secret = process.env.CRON_SECRET;
  if (!secret || secret.trim().length < 24)
    return json({ message: "Scheduler not configured" }, 503);
  const expected = Buffer.from("Bearer " + secret);
  const received = Buffer.from(req.headers.get("authorization") || "");
  if (
    expected.length !== received.length ||
    !timingSafeEqual(expected, received)
  )
    return json({ message: "Unauthorized" }, 401);
  try {
    const { db } = await connectDB();
    const start = Date.now();
    const only = new URL(req.url).searchParams.get("delivery") === "only";
    const run = async () => ({
      ...(only ? {} : await checkSubscriptions(start + 20000)),
      delivery: await drainDeliveries(start + 37000),
    });
    const result = only
      ? await run()
      : await observedJob(db, "subscription-reminders", run);
    return json(
      result,
      result.failed || result.more || result.delivery.more ? 503 : 200,
    );
  } catch (error) {
    console.error("Subscription scheduler failed", error.name, error.code);
    return json({ message: "Subscription check failed" }, 500);
  }
}
