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

  const centre = searchParams.get("view") === "centre";
  const filter = searchParams.get("filter") ?? "all";
  if (centre && !["all", "unread"].includes(filter)) return json({ message: "Invalid filter" }, 400);
  const unread = { user: user._id, isRead: false };
  const query = centre && filter === "unread" ? unread : { user: user._id };
  const rows = Notification.find(query)
    .sort({ createdAt: -1, _id: -1 })
    .skip((page - 1) * limit)
    .limit(limit)
    .lean()
    .maxTimeMS(8000);

  // Keep the existing array contract for the web and React Native.
  if (!centre) return json(await rows);
  const [notifications, unreadCount] = await Promise.all([
    rows.limit(limit + 1), Notification.countDocuments(unread).maxTimeMS(8000),
  ]);
  return json({ notifications: notifications.slice(0, limit), page, unreadCount, hasMore: notifications.length > limit });
});
