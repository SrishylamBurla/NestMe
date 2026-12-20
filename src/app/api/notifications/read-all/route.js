import Notification from "@/models/Notification";
import { protectedRoute, json } from "@/lib/apiProtection";

export const PUT = protectedRoute(async (_req, _ctx, user) => {
  const result = await Notification.updateMany(
    { user: user._id, isRead: false }, { $set: { isRead: true } },
  );
  if (result.modifiedCount) global.io?.to(String(user._id)).emit("notifications:changed");
  return json({ success: true, updated: result.modifiedCount });
});
