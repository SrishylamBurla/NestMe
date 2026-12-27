import { timingSafeEqual } from "node:crypto";
import connectDB from "@/lib/db";
import { json } from "@/lib/apiProtection";
import { observedJob } from "@/lib/jobMonitor";
import { checkLeadReminders } from "@/lib/leadReminders";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

export async function GET(req) {
  const secret = process.env.CRON_SECRET;
  if (!secret || secret.trim().length < 24) return json({ message: "Scheduler not configured" }, 503);
  const expected = Buffer.from("Bearer " + secret);
  const received = Buffer.from(req.headers.get("authorization") || "");
  if (expected.length !== received.length || !timingSafeEqual(expected, received))
    return json({ message: "Unauthorized" }, 401);
  try {
    const start = Date.now();
    const { db } = await connectDB();
    const result = await observedJob(db, "lead-follow-reminders", () => checkLeadReminders(new Date(), start + 35000));
    return json(result, result.failed || result.more || result.delivery.failed ? 503 : 200);
  } catch (error) {
    console.error("Lead reminder scheduler failed", error?.name);
    return json({ message: "Lead reminder check failed" }, 500);
  }
}
