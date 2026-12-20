import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { ApiError } from "../src/lib/requestSecurity.js";
import { retryReasons,canRetry,historyPipeline,termFilter,parseFilters } from "../src/lib/adminNotificationRules.js";

const parse=s=>parseFilters(new URLSearchParams(s));
test("admin notification filters are bounded and search is literal",()=>{
  for(const value of ["page=-1","page=1.2","page=10001","channel=bad","state=unknown","view=terms&state=failed","q="+"x".repeat(81)])
    assert.throws(()=>parse(value),ApiError);
  const pipeline=historyPipeline(parse("q=.*&channel=push&state=failed&page=3&account=missing"),new Date());
  assert.deepEqual(pipeline[0].$match,{channel:"push",state:"failed"});
  assert.ok(pipeline.some(row=>row.$match?.account==="missing"));
  assert.equal(pipeline.at(-2).$match.$or[0]["owner.name"].$regex,"\\.\\*");
  const facet=pipeline.at(-1).$facet;
  assert.deepEqual(facet.rows.slice(0,2),[{$skip:30},{$limit:15}]);
  assert.doesNotMatch(JSON.stringify(facet),/recipientHash|fcmTokens|paymentId|email|lease/);
});
test("term filters distinguish overdue, expired and upcoming through the seventh IST date",()=>{
  const now=new Date("2026-12-31T20:00:00Z");
  assert.deepEqual(termFilter("overdue",now),{status:"active",endDate:{$lte:now}});
  assert.deepEqual(termFilter("expired",now),{status:"expired"});
  assert.equal(termFilter("upcoming",now).endDate.$lt.toISOString(),"2027-01-08T18:30:00.000Z");
});
test("only active accounts with enabled recoverable failures can request a manual retry",()=>{
  const job={channel:"email",account:"active",state:"failed",reason:"email-auth"};
  assert.ok(canRetry(job,{email:true}));
  assert.ok(!canRetry(job,{email:false}));
  for(const patch of [{state:"accepted"},{state:"retry"},{account:"missing"},{account:"inactive"},{account:"deleted"},{reason:"lease-expired"},{reason:"invalid-token"},{manualAt:new Date()}])
    assert.ok(!canRetry({...job,...patch},{email:true}));
});
function fixture(eligible=true){
  let sends=0,claimed=false;
  const id="a".repeat(64);
  const job={_id:id,user:"user",state:"failed",reason:"provider-error",attempts:3};
  const query=result=>({select(){return this;},sort(){return this;},lean:async()=>result});
  const deps={
    protectedRoute:(fn,roles)=>{assert.deepEqual(roles,["admin"]);return fn;},
    json:value=>value,readJson:async req=>req,rateLimit:async()=>null,ApiError,retryReasons,
    randomUUID:()=>"lease",currentTarget:()=>eligible,
    User:{findById:()=>query({})},Subscription:{findOne:()=>query({})},
    Delivery:{
      findOne(filter){assert.equal(filter.state,"failed");return query(job);},
      findOneAndUpdate(filter,update){
        assert.deepEqual(filter.manualAt,{$exists:false});
        assert.equal(update.$set.manualBy,"admin");
        assert.equal(update.$inc.attempts,1);
        if(claimed)return query(null);
        claimed=true;return query(job);
      },
      updateOne:async filter=>{assert.equal(filter.lease,"lease");return {modifiedCount:1};},
    },
    handle:async()=>{sends++;return {state:"accepted"};},
  };
  const code=readFileSync(new URL("../src/app/api/admin/notifications/route.js",import.meta.url),"utf8")
    .replace(/^import .*$/gm,"").replaceAll("export ","");
  const post=Function(...Object.keys(deps),code+"\nreturn POST;")(...Object.values(deps));
  return {run:(key=id)=>post({id:key},{},{_id:"admin"}),sends:()=>sends};
}
test("admin-only retry rejects stale recipient and malformed IDs before claiming",async()=>{
  const f=fixture(false);
  await assert.rejects(f.run("bad"),{status:400});
  await assert.rejects(f.run(),{status:409});
  assert.equal(f.sends(),0);
});
test("two competing manual retries can claim a failure only once",async()=>{
  const f=fixture();
  const responses=await Promise.allSettled([f.run(),f.run()]);
  assert.equal(f.sends(),1);
  assert.equal(responses.find(r=>r.status==="rejected").reason.status,409);
  assert.equal(responses.find(r=>r.status==="fulfilled").value.state,"accepted");
});
