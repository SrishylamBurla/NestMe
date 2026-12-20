import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { reminderHorizon, renewalStage, renewalNotice } from "../src/lib/renewalTiming.js";
import { notificationDestination } from "../src/lib/notificationDestination.js";
import { activeSubscriptionQuery, listingAllowed } from "../src/lib/securityRules.js";
const end = new Date("2027-01-02T00:15:00+05:30");
const plan = {_id:"plan",user:"owner",status:"active",endDate:end};
const at = date => new Date(date+"T09:00:00+05:30");

test("IST date boundaries across New Year and exact expiry",()=>{
  assert.equal(renewalStage(end,at("2026-12-25")),null);
  assert.ok(reminderHorizon(at("2026-12-25")) < end);
  assert.ok(reminderHorizon(at("2026-12-26")) > end);
  const first=renewalStage(end,at("2026-12-26"));
  assert.equal(first.stage,"7d");
  assert.equal(first.next.toISOString(),"2026-12-29T18:30:00.000Z");
  const second=renewalStage(end,first.next);
  assert.equal(second.stage,"3d");
  const third=renewalStage(end,second.next);
  assert.equal(third.stage,"1d");
  assert.deepEqual(third.next,end);
  assert.equal(renewalStage(end,new Date(+end-1)).stage,"1d");
  assert.equal(renewalStage(end,end).stage,"expired");
  assert.deepEqual(activeSubscriptionQuery("owner",end).endDate,{$gt:end});
});
test("late run uses actual remaining days and a stable stage key",()=>{
  const late=renewalNotice(plan,renewalStage(end,at("2026-12-31")));
  assert.match(late.title,/2 days/);
  assert.match(late.message,/IST/);
  assert.equal(notificationDestination(late),"/subscribe");
  assert.equal(late.alertKey,renewalNotice(plan,renewalStage(end,at("2026-12-30"))).alertKey);
  assert.notEqual(late.alertKey,renewalNotice(plan,renewalStage(end,end)).alertKey);
});
function setup({latest="plan",role="agent",status="active",fail=false}={}){
  const row={...plan,status},owner={role},sent=[],stored=new Set();
  let committed;
  const session={};
  const chain=value=>({sort(){return this;},select(){return this;},session(s){assert.equal(s,session);return this;},lean:async()=>value});
  const deps={jobsFor:()=>[],reminderHorizon,renewalStage,renewalNotice,
    mongoose:{connection:{transaction:async fn=>{
      committed=false;const value=await fn(session);committed=true;return value;
    }}},
    Subscription:{
      findOne:filter=>{
        if(!filter._id)return chain({_id:latest});
        assert.equal(filter.status,"active");
        const now=filter.$or[1].nextReminderAt.$lte;
        return chain(row.status===filter.status && row.endDate<filter.endDate.$lt &&
          (!row.nextReminderAt || row.nextReminderAt<=now)?row:null);
      },
      updateOne:async(filter,update,opts)=>{assert.equal(opts.session,session);Object.assign(row,update.$set);},
    },
    User:{findById:()=>chain(owner),updateOne:async(filter,update,opts)=>{
      assert.equal(opts.session,session);assert.equal(filter.role,"agent");Object.assign(owner,update.$set);
    }},
    Notification:{updateOne:async(filter,update,opts)=>{
      assert.equal(opts.session,session);assert.ok(opts.upsert);assert.equal(filter.user,"owner");
      assert.equal(update.$setOnInsert.alertKey,filter.alertKey);
      if(fail)throw Error("write failed");
      const already=stored.has(filter.alertKey);stored.add(filter.alertKey);return {upsertedCount:already?0:1};
    }},
    publishEvent:note=>{assert.ok(committed);sent.push(note);},
  };
  const code=readFileSync(new URL("../src/lib/subscriptionReminders.js",import.meta.url),"utf8")
    .replace(/^import .*$/gm,"").replaceAll("export ","");
  const run=Function(...Object.keys(deps),code+"\nreturn processPlan;")(...Object.values(deps));
  return {run:now=>run(row._id,now),row,owner,sent};
}
test("daily retries produce three reminders and one expiry, keeping the free allowance",async()=>{
  const {run,row,owner,sent}=setup();
  for(const now of [at("2026-12-26"),at("2026-12-30"),at("2027-01-01"),end]){
    await run(now);await run(now);
  }
  assert.equal(sent.length,4);
  assert.equal(row.status,"expired");
  assert.equal(owner.role,"user");
  assert.equal(listingAllowed(owner,null,0),true);
  assert.equal(listingAllowed(owner,null,1),false);
  assert.equal(listingAllowed(owner,null,5),false);
});
test("a newer term protects the account and suppresses stale expiry",async()=>{
  const {run,owner,sent}=setup({latest:"renewed"});
  await run(end);assert.equal(owner.role,"agent");assert.equal(sent.length,0);
});
test("cancelled plans and admins cannot be downgraded or reminded",async()=>{
  for(const options of [{status:"cancelled"},{role:"admin"}]){
    const {run,owner,sent}=setup(options);
    await run(end);assert.equal(owner.role,options.role||"agent");assert.equal(sent.length,0);
  }
});
test("notification insert failure never publishes socket event",async()=>{
  const {run,sent}=setup({fail:true});
  await assert.rejects(run(at("2026-12-26")),/write failed/);
  assert.equal(sent.length,0);
});
