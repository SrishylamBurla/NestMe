import Notification from "@/models/Notification";
import { protectedRoute, json } from "@/lib/apiProtection";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function boundedInteger(value, defaultValue, max) {
  if (value === null || value.trim() === "") return defaultValue;
  const number = Number(value);
  if (!Number.isFinite(number)) return defaultValue;
  return Math.max(1, Math.min(max, Math.floor(number)));
}

export const GET = protectedRoute(async (req, _ctx, user) => {
  const { searchParams } = new URL(req.url);
  const page = boundedInteger(searchParams.get("page"), 1, 10000);
  const limit = boundedInteger(searchParams.get("limit"), 20, 100);

  const notifications = await Notification.find({ user: user._id })
    .sort({ createdAt: -1, _id: -1 })
    .skip((page - 1) * limit)
    .limit(limit)
    .lean()
    .maxTimeMS(8000);

  // Keep the existing array contract for the web and React Native.
  return json(notifications);
});