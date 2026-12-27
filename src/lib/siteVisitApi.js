import Notification from "@/models/Notification";
import SiteVisit from "@/models/SiteVisit";
import User from "@/models/User";
import "@/models/Property";
import mongoose from "mongoose";
import { visitEvent, publishEvent } from "@/lib/notificationEvents";
import { sendPushNotification } from "@/lib/sendPushNotification";

// Delivery is best-effort and must never undo a committed visit or notification.
// Keep contact details and visit notes out of lock-screen push payloads.
async function deliverVisitPush(note) {
  publishEvent(note);
  try {
    const account = await User.findById(note.user).select("fcmTokens accountStatus");
    if (!account || (account.accountStatus && account.accountStatus !== "active")) return;
    const tokens = [...new Set((account.fcmTokens || []).filter(token => typeof token === "string" && token))];
    if (!tokens.length) return;
    await sendPushNotification(tokens, {
      title: note.title,
      body: "Open NestMe to review your site visit.",
      data: {
        type: note.type,
        link: note.link,
        entityId: String(note.entityId),
      },
    });
  } catch (error) {
    console.warn("Site visit push delivery failed", error?.name || "Error");
  }
}

export async function saveVisitEvent(write, recipient, title) {
  const result = await mongoose.connection.transaction(async session => {
    const visit = await write(session);
    if (!visit) return null;
    const note = visitEvent(visit, recipient, title);
    await Notification.create([note], {session});
    return {visit, note};
  });
  if (!result) return null;
  await deliverVisitPush(result.note);
  return result.visit;
}

export async function visitList(user) {
  return SiteVisit.find({$or:[{buyer:user._id},{host:user._id}]}).sort({startsAt:-1}).limit(100).populate("property","title city address listingStatus").lean();
}

export async function checkVisitReminders(now = new Date(), deadline = Infinity) {
  const until = new Date(+now + 24 * 3600000);
  const visits = await SiteVisit.find({status:"confirmed",startsAt:{$gt:now,$lte:until},reminderRevision:{$exists:false}}).sort({startsAt:1}).limit(101).lean().maxTimeMS(4000);
  let processed = 0, failed = 0;
  for (const v of visits.slice(0,100)) {
    if (Date.now() >= deadline) return {processed,failed,more:true};
    try {
      for (const user of [v.buyer,v.host]) {
        if (Date.now() >= deadline) return {processed,failed,more:true};
        const note = {
          user,
          alertKey: `visit-reminder:${v._id}:${v.revision}`,
          title: "Upcoming property visit",
          message: `Confirmed visit at ${new Date(v.startsAt).toLocaleString("en-IN",{timeZone:"Asia/Kolkata"})} IST`,
          type: "system",
          link: "/site-visits",
          entityId: v._id,
        };
        // Only the worker that inserts the unique alert attempts push. A retry
        // after a partial batch must not resend a reminder already recorded.
        const inserted = await Notification.updateOne(
          {user,alertKey:note.alertKey},
          {$setOnInsert:note},
          {upsert:true},
        );
        if (inserted.upsertedCount === 1) await deliverVisitPush(note);
      }
      await SiteVisit.updateOne({_id:v._id,revision:v.revision,status:"confirmed"},{$set:{reminderRevision:v.revision}});
      processed++;
    } catch (e) {
      failed++;
      console.error("VISIT REMINDER",e.name);
    }
  }
  return {processed,failed,more:visits.length>100};
}
