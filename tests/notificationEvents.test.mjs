import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { publishEvent, reviewEvent, visitEvent } from "../src/lib/notificationEvents.js";
import { validObjectId } from "../src/lib/securityRules.js";
import { notificationDestination } from "../src/lib/notificationDestination.js";

const id = "123456789012345678901234";
function load(file, name, deps) {
  const source=readFileSync(new URL("../src/"+file+".js",import.meta.url),"utf8")
    .replace(/^import .*$/gm,"").replaceAll("export ","");
  return Function(...Object.keys(deps),source+"\nreturn "+name)(...Object.values(deps));
}
function harness(){
  const stored=[],sent=[];
  const session={withTransaction:async fn=>transaction(fn),endSession:async()=>{}};
  let committed=false;
  async function transaction(fn){
    committed=false;
    const result=await fn(session);
    committed=true;
    return result;
  }
  const deps={
    mongoose:{connection:{transaction},startSession:async()=>session,types:{},Types:{ObjectId:class {}}},
    Notification:{create:async ([note],opts)=>{assert.equal(opts.session,session);stored.push(note);}},
    publishEvent(note){assert.ok(committed);sent.push(note);},
    User:{findById:()=>({select:async()=>null})},
    protectedRoute:fn=>fn,json:x=>x,readJson:async req=>req,validObjectId,reviewEvent,visitEvent,
  };
  return {deps,stored,sent};
}

test("both review routes suppress repeats and link rejection to the owner workspace",async()=>{
  const {deps,stored,sent}=harness();
  const row={_id:id,owner:"owner",title:"Home",approvalStatus:"pending",qualityRevision:0,listingVerifiedAt:new Date(),
    markModified(field){assert.equal(field,"listingVerifiedAt");},
    $inc(field,amount){this[field]+=amount;},save:async()=>{}};
  deps.Property={findById:()=>({session:async()=>row})};
  const review=load("lib/propertyReview","propertyReview",deps);
  const ctx={params:{id}};
  await review("status")({status:"approved"},ctx);
  await review("approvalStatus")({approvalStatus:"approved"},ctx);
  await review("approvalStatus")({approvalStatus:"rejected",rejectionReason:"Fix address"},ctx);
  await review("approvalStatus")({approvalStatus:"pending"},ctx);
  assert.equal(row.qualityRevision,3);
  assert.equal(row.listingVerifiedAt,null);
  assert.deepEqual(stored.map(n=>n.type),["property-approved","property-rejected","property-pending"]);
  assert.deepEqual(stored.map(notificationDestination),["/properties/"+id,"/my-properties","/my-properties"]);
  assert.match(stored[1].message,/Fix address/);
  assert.ok(stored.every(n=>n.user==="owner"));
  assert.deepEqual(sent,stored);
});
test("visit revisions produce one alert for the other party and none after a conflict or rollback",async()=>{
  const {deps,stored,sent}=harness();
  const save=load("lib/siteVisitApi","saveVisitEvent",deps);
  const visit={_id:id,revision:1,status:"confirmed",startsAt:"2026-01-01T10:00:00Z",phone:"private"};
  await save(()=>visit,"buyer","Confirmed");
  await save(()=>null,"host","Cancelled");
  assert.equal(stored[0].user,"buyer");
  assert.equal(stored[0].alertKey,"visit:"+id+":1");
  assert.equal(stored[0].link,"/site-visits");
  assert.ok(!JSON.stringify(stored).includes("private"));
  deps.Notification.create=async()=>{throw Error("rollback");};
  await assert.rejects(save(()=>visit,"buyer","Confirmed"),/rollback/);
  assert.equal(sent.length,1);
});
test("lead notification follows active assignment or falls back to owner",async()=>{
  for(const active of [true,false]){
    const {deps,stored,sent}=harness();
    const query=x=>({session:async()=>x});
    Object.assign(deps,{
      publicListings:{},normalizeEmail:x=>x,rateLimit:async()=>null,activeSubscriptionQuery:()=>({}),
      Property:{findOne:()=>query({_id:id,owner:"owner",agent:id,title:"Home"}),updateOne:async()=>{}},
      Lead:{exists:()=>query(null),create:async()=>[{_id:id}]},
      AgentProfile:{findById:()=>query({_id:id,user:"agent"})},
      Subscription:{exists:()=>query(active)},
    });
    await load("lib/leadSubmission","submitLead",deps)({propertyId:id},{_id:"buyer"});
    assert.equal(stored[0].user,active?"agent":"owner");
    assert.equal(notificationDestination(stored[0]),active?"/agents/"+id+"/leads":"/my-leads");
    assert.deepEqual(sent,stored);
  }
});
test("cancellation records the original subscription ID and sends after commit",async()=>{
  const {deps,stored,sent}=harness();
  deps.User.findOneAndUpdate=async()=>({});
  deps.User.updateOne=async()=>{};
  deps.Subscription={exists:()=>({session:async()=>({_id:id})}),updateMany:async()=>{}};
  deps.activeSubscriptionQuery=()=>({});
  const cancel=load("app/api/agent/subscribe/cancel/route","POST",deps);
  await cancel({}, {}, {_id:"owner"});
  assert.equal(stored[0].alertKey,"cancel:"+id);
  assert.equal(stored[0].user,"owner");
  assert.deepEqual(sent,stored);
});
test("socket event targets the recipient without sending private fields",()=>{
  const previous=global.io;
  const calls=[];
  try{
    global.io={to:room=>({emit:(name,data)=>calls.push({room,name,data})})};
    publishEvent({user:"owner",message:"private",title:"Approved",link:"/my-properties"});
    assert.equal(calls[0].name,"notification");
    assert.equal(calls[0].room,"owner");
    assert.ok(!JSON.stringify(calls).includes("private"));
  }finally{global.io=previous;}
});
