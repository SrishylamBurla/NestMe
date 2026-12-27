import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { visitEvent } from "../src/lib/notificationEvents.js";

const source = readFileSync(new URL("../src/lib/siteVisitApi.js", import.meta.url), "utf8")
  .replace(/^import .*$/gm, "").replaceAll("export ", "");
const visit = {_id:"123456789012345678901234",revision:2,startsAt:"2026-12-28T10:00:00Z",status:"confirmed",buyer:"buyer",host:"host",phone:"private-phone",note:"private-note"};

function setup({accountStatus="active", tokens=["token-a","token-a"], failPush=false, failCommit=false}={}) {
  const stored=[], published=[], pushes=[], lookedUp=[], inserted=new Set(), marked=[];
  let committed = false;
  const deps = {
    mongoose: {connection:{transaction:async fn=>{
      committed=false;
      const result=await fn({});
      if(failCommit) throw Error("rollback");
      committed=true;
      return result;
    }}},
    Notification: {
      create:async ([note])=>stored.push(note),
      updateOne:async (filter,update)=>{
        const key=filter.user+":"+filter.alertKey;
        if(inserted.has(key))return {upsertedCount:0};
        inserted.add(key);
        stored.push(update.$setOnInsert);
        committed=true;
        return {upsertedCount:1};
      },
    },
    SiteVisit: {
      find:()=>({sort:()=>({limit:()=>({lean:()=>({maxTimeMS:async()=>[visit]})})})}),
      updateOne:async (...args)=>marked.push(args),
    },
    User:{findById:id=>({select:async()=>{
      assert.ok(committed);
      lookedUp.push(id);
      return {accountStatus,fcmTokens:tokens};
    }})},
    publishEvent:note=>{assert.ok(committed);published.push(note);},
    sendPushNotification:async (devices,payload)=>{
      assert.ok(committed);
      pushes.push({devices,payload});
      if(failPush)throw Error("provider unavailable");
    },
    visitEvent,
  };
  const methods=Function(...Object.keys(deps), source+"\nreturn {saveVisitEvent,checkVisitReminders};")(...Object.values(deps));
  return {...methods,stored,published,pushes,lookedUp,marked};
}
test("each committed visit event pushes only to its recipient with a safe mobile link",async()=>{
  const h=setup();
  for(const [recipient,title] of [["host","New site visit request"],["buyer","Site visit confirmed"],["host","Site visit cancelled"],["buyer","Site visit rescheduled"],["buyer","Site visit declined"],["buyer","Site visit completed"]]){
    assert.equal(await h.saveVisitEvent(async()=>visit,recipient,title),visit);
    assert.equal(h.lookedUp.at(-1),recipient);
    assert.equal(h.pushes.at(-1).payload.title,title);
    assert.equal(h.pushes.at(-1).payload.data.link,"/site-visits");
    assert.equal(h.pushes.at(-1).payload.data.entityId,visit._id);
    assert.deepEqual(h.pushes.at(-1).devices,["token-a"]);
  }
  assert.equal(h.pushes.length,6);
  assert.equal(h.stored.length,6);
  assert.ok(!JSON.stringify(h.pushes).includes("private-"));
});
test("a conflicting visit or failed transaction cannot send push",async()=>{
  const h=setup();
  assert.equal(await h.saveVisitEvent(async()=>null,"host","Cancelled"),null);
  assert.equal(h.pushes.length,0);
  const failed=setup({failCommit:true});
  await assert.rejects(failed.saveVisitEvent(async()=>visit,"buyer","Confirmed"),/rollback/);
  assert.equal(failed.pushes.length,0);
  assert.equal(failed.published.length,0);
});
test("missing tokens, suspended recipients and provider failure leave the stored alert and saved visit intact",async()=>{
  for(const options of [{tokens:[]},{accountStatus:"suspended"},{failPush:true}]){
    const h=setup(options);
    assert.equal(await h.saveVisitEvent(async()=>visit,"buyer","Confirmed"),visit);
    assert.equal(h.stored.length,1);
    assert.equal(h.published.length,1);
    assert.equal(h.pushes.length,options.failPush?1:0);
  }
});
test("a confirmed visit reminder pushes once per participant and revision despite repeat execution",async()=>{
  const h=setup();
  const now=new Date("2026-12-27T12:00:00Z");
  await h.checkVisitReminders(now);
  await h.checkVisitReminders(now);
  assert.deepEqual(h.lookedUp,["buyer","host"]);
  assert.equal(h.pushes.length,2);
  assert.equal(h.stored.length,2);
  assert.equal(h.marked[0][0].revision,visit.revision);
});
