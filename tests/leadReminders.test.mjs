import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { reminderForSchedule, dueReminderQuery, stillDue, eligibleRecipient, reminderNotification, followPushPayload, followTokens } from "../src/lib/leadReminderRules.js";
import { followChange, visiblePlan } from "../src/lib/leadFollow.js";
import Lead from "../src/models/Lead.js";
const user = { _id: "aaaaaaaaaaaaaaaaaaaaaaaa", role: "agent", accountStatus: "active" };
const profile = { _id: "bbbbbbbbbbbbbbbbbbbbbbbb", user: user._id };
const now = new Date("2026-12-27T08:00:00Z");
const due = new Date("2026-12-27T06:30:00Z");
const lead = { _id: "cccccccccccccccccccccccc", owner: user._id, agent: profile._id, status:"new", plan: { due, revision:1, history: [], reminder: reminderForSchedule(profile,1) } };
test("reminders bind the authenticated workspace recipient, not client input", () => {
 assert.equal(lead.plan.reminder.recipient,user._id);
 assert.equal(eligibleRecipient(lead, profile, user, true),true);
 assert.equal(eligibleRecipient(lead, profile, user, false),false);
 assert.equal(eligibleRecipient(lead, profile, {...user,accountStatus:"suspended"},true),false);
 assert.equal(eligibleRecipient(lead, profile, {...user,role:"user"},true),false);
 assert.equal(eligibleRecipient({...lead,owner:null,agent:null},profile,user,true),false);
 assert.equal(eligibleRecipient(lead,{...profile,user:"dddddddddddddddddddddddd"},user,true),false);
});
test("only pending due reminders for open leads are eligible", () => {
 assert.equal(stillDue(lead,now),true);
 assert.equal(stillDue(lead,new Date(+due-1)),false);
 assert.equal(stillDue({...lead,status:"closed"},now),false);
 assert.equal(stillDue({...lead,plan:{...lead.plan,reminder:undefined}},now),false);
 assert.equal(stillDue({...lead,plan:{...lead.plan,reminder:{...lead.plan.reminder,state:"recorded"}}},now),false);
 assert.equal(dueReminderQuery(now)["plan.reminder.state"],"pending");
});
test("notes preserve the schedule key; rescheduling and closing invalidate it", () => {
 const base = { previousStatus:"new", revision:1 };
 const note = followChange(lead,{...base,action:"note",note:"Call"},now);
 assert.equal(note.plan.reminder.scheduleRevision,1);
 assert.equal(note.plan.revision,2);
 const reschedule = followChange(lead,{...base,action:"schedule",when:"2026-12-28T12:00"},now);
 assert.equal(reschedule.plan.reminder,undefined);
 assert.equal(reminderForSchedule(profile,reschedule.plan.revision).scheduleRevision,2);
 assert.equal(followChange(lead,{...base,action:"status",status:"closed"},now).plan.reminder,undefined);
 assert.equal(followChange(lead,{...base,action:"cancel"},now).plan.reminder,undefined);
 assert.equal(visiblePlan(lead.plan).reminder,undefined);
});
test("one stable in-app key per schedule; generic push has no customer data", () => {
 const note = reminderNotification(lead);
 assert.equal(note.alertKey,"lead-follow:"+lead._id+":1");
 assert.equal(note.link,"/agents/"+profile._id+"/leads");
 assert.equal(reminderNotification({...lead,plan:{...lead.plan,revision:10}}).alertKey,note.alertKey);
 const wire = JSON.stringify(followPushPayload());
 assert.ok(!wire.includes(user._id) && !wire.includes(lead._id) && !wire.includes(profile._id));
 assert.deepEqual(followTokens({fcmTokens:["a","a","",null,"a b","b"]}),["a","b"]);
});
test("schema and scheduler wire revision checks, secret authentication, and opt-in push", () => {
 assert.ok(Lead.schema.indexes().some(([fields]) => fields["plan.reminder.state"]===1 && fields["plan.due"]===1));
 const route = readFileSync(new URL("../src/app/api/cron/lead-follow-reminders/route.js",import.meta.url),"utf8");
 const worker = readFileSync(new URL("../src/lib/leadReminders.js",import.meta.url),"utf8");
 assert.match(route,/timingSafeEqual\(expected, received\)/);
 assert.match(worker,/session\.withTransaction/);
 assert.match(worker,/"plan\.revision": lead\.plan\.revision/);
 assert.match(worker,/NESTME_LEAD_FOLLOW_PUSH === "true"/);
});
