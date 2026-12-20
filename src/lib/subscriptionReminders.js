import Delivery from "@/models/RenewalDelivery";
import { jobsFor } from "@/lib/renewalDeliveryRules";
import mongoose from "mongoose";
import Subscription from "@/models/Subscription";
import User from "@/models/User";
import Notification from "@/models/Notification";
import { publishEvent } from "@/lib/notificationEvents";
import { reminderHorizon, renewalStage, renewalNotice } from "@/lib/renewalTiming";

function due(now) {
  return {
    status:"active", endDate:{$lt:reminderHorizon(now)},
    $or:[{nextReminderAt:null},{nextReminderAt:{$lte:now}}],
  };
}

export async function processPlan(id, now) {
  const result = await mongoose.connection.transaction(async session => {
    const plan = await Subscription.findOne({_id:id,...due(now)}).session(session).lean();
    if (!plan) return null;
    const timing = renewalStage(plan.endDate, now);
    if (!timing) return null;
    const expired = timing.stage === "expired";
    const latest = await Subscription.findOne({user:plan.user,status:"active"})
      .sort({endDate:-1,_id:-1}).select("_id").session(session).lean();
    // Updating the same plan as renewal and cancellation forces a retry on conflicts.
    const update = expired ? {status:"expired", nextReminderAt:null} : {nextReminderAt:timing.next};
    await Subscription.updateOne({_id:id,status:"active"},{$set:update},{session});
    if (String(latest?._id) !== String(id)) return {expired};
    const owner = await User.findById(plan.user).select("role accountStatus email isVerified emailSubscribed fcmTokens").session(session).lean();
    if (!owner || owner.role !== "agent") return {expired};
    if (expired) {
      await User.updateOne({_id:plan.user,role:"agent"},{
        $set:{role:"user",subscriptionId:null,agentProfileId:null},$inc:{securityRevision:1},
      },{session});
    }
    if (owner.accountStatus && owner.accountStatus !== "active") return {expired};
    const note = renewalNotice(plan,timing);
    const inserted = await Notification.updateOne({user:plan.user,alertKey:note.alertKey},
      {$setOnInsert:note},{upsert:true,session});
    if (inserted.upsertedCount) {
      const jobs=jobsFor(owner,plan,timing,now);
      if (jobs.length) await Delivery.insertMany(jobs,{session,ordered:true});
    }
    return {expired, note:inserted.upsertedCount ? note : null};
  });
  if (result?.note) publishEvent(result.note);
  return result;
}

export async function checkSubscriptions(deadline = Date.now()+42000) {
  const stats = {processed:0, expired:0, notified:0, failed:0, more:false};
  let cursor;
  while (Date.now() < deadline) {
    const filter = due(new Date());
    if (cursor) filter.$and = [{$or:[{endDate:{$gt:cursor.endDate}},
      {endDate:cursor.endDate,_id:{$gt:cursor._id}}]}];
    const rows = await Subscription.find(filter).sort({endDate:1,_id:1})
      .select("_id endDate").limit(32).lean().maxTimeMS(4000);
    if (!rows.length) return stats;
    for (let i=0; i<rows.length; i+=4) {
      if (Date.now() >= deadline) return {...stats,more:true};
      await Promise.all(rows.slice(i,i+4).map(async row => {
        try {
          const result = await processPlan(row._id,new Date());
          if (!result) return;
          stats.processed++;
          if (result.expired) stats.expired++;
          if (result.note) stats.notified++;
        } catch (error) {
          stats.failed++;
          console.error("Subscription reminder failed",error.name,error.code);
        }
      }));
    }
    if (rows.length < 32) return stats;
    cursor = rows.at(-1);
  }
  return {...stats,more:true};
}
