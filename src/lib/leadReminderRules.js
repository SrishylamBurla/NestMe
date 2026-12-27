import { ACTIVE_ACCOUNT, validObjectId } from "./securityRules.js";
import { canAccessAgentWorkspace } from "./agentAccessRules.js";

const sameId = (a,b) => a != null && b != null && String(a) === String(b);
export function reminderForSchedule(profile, revision) {
  return { agent: profile._id, recipient: profile.user, scheduleRevision: revision, state: "pending" };
}
export function dueReminderQuery(now) {
  return { "plan.reminder.state": "pending", "plan.due": { $type: "date", $lte: now }, status: { $in: ["new", "contacted"] } };
}
export function stillDue(lead, now) {
  const plan = lead?.plan, reminder = plan?.reminder;
  return ["new","contacted"].includes(lead?.status) && reminder?.state === "pending" &&
    Number.isSafeInteger(reminder.scheduleRevision) && reminder.scheduleRevision > 0 &&
    validObjectId(String(reminder.agent)) && validObjectId(String(reminder.recipient)) &&
    plan.due != null && Number.isFinite(+new Date(plan.due)) && +new Date(plan.due) <= +now;
}
export function eligibleRecipient(lead, profile, user, hasSubscription) {
  const reminder = lead?.plan?.reminder;
  return !!reminder && ACTIVE_ACCOUNT(user) && user.role === "agent" && !!hasSubscription &&
    sameId(reminder.recipient, user._id) && sameId(reminder.agent, profile?._id) &&
    canAccessAgentWorkspace(user, profile) &&
    (sameId(lead.agent, profile._id) || sameId(lead.owner, profile.user));
}
export function reminderNotification(lead) {
  const r = lead.plan.reminder;
  return {
    user: r.recipient,
    alertKey: "lead-follow:" + lead._id + ":" + r.scheduleRevision,
    title: "Lead follow-up due",
    message: "A scheduled follow-up is due. Open your leads to review it.",
    type: "system", priority: "high", entityId: lead._id,
    link: "/agents/" + r.agent + "/leads",
  };
}
// No customer data or lead IDs in the push payload, including on a detached device.
export const followPushPayload = () => ({
  notification: { title: "NestMe", body: "Open NestMe to review your updates." },
  data: { url: "/my-leads" },
  android: { priority: "high", ttl: 3600000, notification: { channelId: "default" } },
});
export function followTokens(user) {
  return [...new Set((user?.fcmTokens || []).filter(t => typeof t === "string" && t.length && t.length <= 4096 && !/\s/.test(t)))].slice(0, 100);
}
