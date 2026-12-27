import mongoose from "mongoose";
import Lead from "@/models/Lead";
import User from "@/models/User";
import AgentProfile from "@/models/AgentProfile";
import Subscription from "@/models/Subscription";
import Notification from "@/models/Notification";
import { activeSubscriptionQuery } from "@/lib/securityRules";
import { messaging } from "@/lib/firebaseAdmin";
import { publishEvent } from "@/lib/notificationEvents";
import { dueReminderQuery, stillDue, eligibleRecipient, reminderNotification, followPushPayload, followTokens } from "@/lib/leadReminderRules";

async function accountScope(lead, now, session = null) {
  const r = lead.plan.reminder;
  // Sequential reads, since parallel work is not supported inside MongoDB transactions.
  const profile = await AgentProfile.findById(r.agent).select("_id user").session(session).lean().maxTimeMS(4000);
  const user = await User.findById(r.recipient).select("_id role accountStatus fcmTokens").session(session).lean().maxTimeMS(4000);
  const subscription = await Subscription.exists(activeSubscriptionQuery(r.recipient, now)).session(session).maxTimeMS(4000);
  return eligibleRecipient(lead, profile, user, subscription) ? user : null;
}

async function recordReminder(id, now) {
  const session = await mongoose.startSession();
  let outcome = null;
  try {
    await session.withTransaction(async () => {
      outcome = null;
      const lead = await Lead.findOne({ _id: id, ...dueReminderQuery(now) }).select("+plan").session(session).lean().maxTimeMS(4000);
      if (!stillDue(lead, now)) return;
      const r = lead.plan.reminder;
      const user = await accountScope(lead, now, session);
      const changed = await Lead.updateOne(
        { _id: id, ...dueReminderQuery(now), "plan.revision": lead.plan.revision, "plan.reminder.scheduleRevision": r.scheduleRevision },
        { $set: { "plan.reminder.state": user ? "recorded" : "skipped", "plan.reminder.processedAt": now },
          $inc: { "plan.revision": 1 } }, { session, runValidators: true }
      ).maxTimeMS(4000);
      if (!changed.modifiedCount) return;
      if (!user) { outcome = { skipped: true }; return; }
      const note = reminderNotification(lead);
      const inserted = await Notification.updateOne({ user: note.user, alertKey: note.alertKey }, { $setOnInsert: note },
        { session, upsert: true, runValidators: true }).maxTimeMS(4000);
      outcome = { note, scheduleRevision: r.scheduleRevision, created: inserted.upsertedCount === 1 };
    }, { maxCommitTimeMS: 4000 });
    return outcome;
  } finally { await session.endSession(); }
}

async function pushIfCurrent(id, outcome) {
  const lead = await Lead.findOne({ _id: id, status: { $in: ["new", "contacted"] },
    "plan.reminder.scheduleRevision": outcome.scheduleRevision, "plan.reminder.state": "recorded" })
    .select("+plan").lean().maxTimeMS(4000);
  if (!lead) return { accepted: 0, failed: 0 };
  const user = await accountScope(lead, new Date());
  const tokens = followTokens(user);
  if (!tokens.length) return { accepted: 0, failed: 0 };
  const result = await messaging.sendEachForMulticast({ ...followPushPayload(), tokens });
  // Unregistered device tokens are removed only from the validated recipient.
  const invalid = tokens.filter((_, i) => ["messaging/invalid-registration-token","messaging/registration-token-not-registered"].includes(result.responses[i]?.error?.code));
  if (invalid.length) await User.updateOne({ _id: user._id }, { $pull: { fcmTokens: { $in: invalid } } });
  return { accepted: result.successCount, failed: result.failureCount };
}

export async function checkLeadReminders(now = new Date(), deadline = Date.now() + 25000) {
  const stats = { processed: 0, notified: 0, skipped: 0, failed: 0, delivery: { accepted: 0, failed: 0 }, more: false };
  const due = await Lead.find(dueReminderQuery(now)).select("_id").sort({ "plan.due": 1, _id: 1 }).limit(26).lean().maxTimeMS(4000);
  for (const row of due.slice(0,25)) {
    if (Date.now() >= deadline) { stats.more = true; break; }
    try {
      const outcome = await recordReminder(row._id, now);
      if (!outcome) continue;
      stats.processed++;
      if (outcome.skipped) { stats.skipped++; continue; }
      if (!outcome.created) continue;
      stats.notified++;
      publishEvent(outcome.note);
      // Optional best-effort push. In-app alert is committed first; no duplicate
      // pushes on scheduler retries. Crash/provider failures can miss the push,
      // but the in-app notification remains and the job reports delivery failures.
      if (process.env.NESTME_LEAD_FOLLOW_PUSH === "true") {
        if (Date.now() >= deadline) { stats.delivery.failed++; continue; }
        try {
          const result = await pushIfCurrent(row._id, outcome);
          stats.delivery.accepted += result.accepted;
          stats.delivery.failed += result.failed;
        } catch (error) { stats.delivery.failed++; console.warn("Lead reminder push failed", error?.name); }
      }
    } catch (error) { stats.failed++; console.warn("Lead reminder processing failed", error?.name); }
  }
  stats.more ||= due.length > 25 || Boolean(await Lead.exists(dueReminderQuery(now)).maxTimeMS(4000));
  return stats;
}
