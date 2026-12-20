import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {currentTarget, failureState, jobsFor, renewalEmail} from "../src/lib/renewalDeliveryRules.js";
import {renewalStage, renewalNotice} from "../src/lib/renewalTiming.js";

const now=new Date("2026-12-01T09:00:00+05:30");
const plan={_id:"plan",user:"user",status:"active",endDate:new Date(+now+7*86400000)};
const timing=renewalStage(plan.endDate,now);
const env={NESTME_RENEWAL_EMAIL:"true",NESTME_RENEWAL_PUSH:"true"};
const owner={role:"agent",isVerified:true,email:"test@example.org",fcmTokens:["device-a","device-b","device-a"]};
const jobs=jobsFor(owner,plan,timing,now,env);

test("delivery switches default off and recipient keys are stable, distinct and opaque",()=>{
  assert.deepEqual(jobsFor(owner,plan,timing,now,{}),[]);
  assert.equal(jobs.length,3);
  assert.equal(new Set(jobs.map(j=>j._id)).size,3);
  assert.deepEqual(jobsFor(owner,plan,timing,now,env),jobs);
  assert.doesNotMatch(JSON.stringify(jobs),/device-a|test@example/);
});
test("email opt-out, verification and changed addresses are checked again at send time",()=>{
  assert.equal(currentTarget(jobs[0],owner,plan,now,env),owner.email);
  for(const patch of [{emailSubscribed:false},{email:"other@example.org"},{isVerified:false},{accountStatus:"suspended"}]){
    assert.equal(currentTarget(jobs[0],{...owner,...patch},plan,now,env),null);
  }
  assert.equal(jobsFor({...owner,emailSubscribed:false},plan,timing,now,env).length,2);
});
test("cancelled, renewed, superseded and detached device jobs cannot send",()=>{
  for(const patch of [{status:"cancelled"},{_id:"new"},{endDate:new Date(+plan.endDate+86400000)}]){
    assert.equal(currentTarget(jobs[1],owner,{...plan,...patch},now,env),null);
  }
  assert.equal(currentTarget(jobs[1],owner,plan,new Date(+now+5*86400000),env),null);
  assert.equal(currentTarget(jobs[1],{...owner,fcmTokens:["device-b"]},plan,now,env),null);
  assert.equal(currentTarget(jobs[1],owner,plan,now,{}),null);
});
test("historical expiry backlog stays in app and a recent expiry is eligible only for the free owner",()=>{
  const expired={...plan,status:"expired"};
  const stage=renewalStage(plan.endDate,plan.endDate);
  assert.equal(jobsFor(owner,expired,stage,new Date(+plan.endDate+4*86400000),env).length,0);
  const [job]=jobsFor(owner,expired,stage,plan.endDate,env);
  assert.equal(currentTarget(job,{...owner,role:"user"},expired,plan.endDate,env),owner.email);
  assert.equal(currentTarget(job,owner,expired,plan.endDate,env),null);
});
test("retry delays and permanent failures are bounded",()=>{
  assert.equal(+failureState({},1,now).dueAt,+now+900000);
  assert.equal(+failureState({},2,now).dueAt,+now+3600000);
  assert.equal(failureState({},3,now).state,"failed");
  assert.equal(failureState({responseCode:550},1,now).state,"failed");
  assert.equal(failureState({code:"messaging/registration-token-not-registered"},1,now).reason,"invalid-token");
});
test("email includes safe markup, text fallback, plan URL and expiry in IST",()=>{
  const note=renewalNotice(plan,timing);
  const mail=renewalEmail({...note,title:"<test>"},"https://www.nestme.in",owner.email,"test-token");
  assert.match(mail.html,/&lt;test&gt;/);
  assert.match(mail.text,/IST/);
  assert.ok(mail.html.includes("email=test%40example.org&amp;token=test-token"));
  assert.match(mail.text,/https:\/\/www.nestme.in\/subscribe/);
  assert.throws(()=>renewalEmail(note,"http://example.org"));
});
test("queue workers isolate push failures, claim leases and skip a payment renewal before sending",async()=>{
  const rows=structuredClone(jobs.slice(1)).map(j=>({...j,dueAt:new Date(0)}));
  const sent=[],removed=[];
  const query=value=>({sort(){return this;},select(){return this;},lean:async()=>value});
  let latest=plan;
  const deps={
    randomUUID:()=>String(Math.random()),
    currentTarget:(j,u,p)=>currentTarget(j,u,p,now,env),failureState,renewalStage:()=>timing,renewalNotice,
    messaging:{send:async payload=>{
      sent.push(payload.token);
      if(payload.token==="device-b")throw {code:"messaging/registration-token-not-registered"};
    }},
    User:{findById:()=>query(owner),updateOne:async (filter,op)=>removed.push(op.$pull.fcmTokens)},
    Subscription:{findOne:()=>query(latest)},
    Delivery:{
      updateMany:async()=>{},exists:async()=>false,
      findOneAndUpdate(filter,update){
        assert.equal(filter.attempts.$lt,3);
        const row=rows.find(j=>filter.state.$in.includes(j.state)&&j.dueAt<=filter.dueAt.$lte);
        if(row){Object.assign(row,update.$set);row.attempts++;}
        return query(row);
      },
      async updateOne(filter,op){
        const row=rows.find(j=>j._id===filter._id && j.lease===filter.lease);
        assert.ok(row);Object.assign(row,op.$set);return {modifiedCount:1};
      },
    },
  };
  const code=readFileSync(new URL("../src/lib/renewalDelivery.js",import.meta.url),"utf8").replace(/^import .*$/gm,"").replaceAll("export ","");
  const drain=Function(...Object.keys(deps),code+"\nreturn drainDeliveries;")(...Object.values(deps));
  const result=await drain(Date.now()+5000);
  assert.equal(result.accepted,1);assert.equal(result.failed,1);
  assert.deepEqual(removed,["device-b"]);
  latest={...plan,_id:"new"};
  rows.push({...jobs[0],dueAt:new Date(0)});
  assert.equal((await drain(Date.now()+5000)).skipped,1);
  assert.deepEqual(sent.sort(),["device-a","device-b"]);
});
test("Nodemailer composes both parts without a network connection", async()=>{
  const {default:nodemailer}=await import("nodemailer");
  const mail=renewalEmail(renewalNotice(plan,timing),"https://www.nestme.in",owner.email,"test-token");
  const transport=nodemailer.createTransport({streamTransport:true,buffer:true});
  const result=await transport.sendMail({...mail,from:"no-reply@example.org",to:{address:owner.email,name:""}});
  assert.deepEqual(result.envelope.to,[owner.email]);
  assert.match(result.message.toString(),/multipart\/alternative/);
  assert.match(result.message.toString(),/Content-Type: text\/plain/);
  assert.match(result.message.toString(),/Content-Type: text\/html/);
});
