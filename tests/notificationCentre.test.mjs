import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { notificationDestination } from "../src/lib/notificationDestination.js";
import { listingDestination } from "../src/lib/listingNavigation.js";
import { validObjectId } from "../src/lib/securityRules.js";

const id = "507f1f77bcf86cd799439011";
function route(path, method, model) {
  const code = readFileSync(new URL("../src/app/api/notifications/"+path+"route.js",import.meta.url),"utf8")
    .replace(/^import .*$/gm,"").replaceAll("export const","const");
  const fn = Function("Notification","protectedRoute","json","validObjectId",code+"\nreturn "+method)(
    model, handler => handler, (body,status=200) => ({body,status}), validObjectId);
  return (query="", key=id) => fn({url:"https://nestme.in/api/notifications?"+query},{params:Promise.resolve({id:key})},{_id:id});
}
test("existing mobile response is an array, history is paginated with account-wide counts",async()=>{
  const rows=Array.from({length:43},(_,i)=>({i}));
  const get=route("","GET",{
    find(filter){
      assert.equal(filter.user,id);
      let from,limit;
      return {
        sort(sort){assert.deepEqual(sort,{createdAt:-1,_id:-1});return this;},
        skip(skip){from=skip;return this;},limit(n){limit=n;return this;},lean(){return this;},
        maxTimeMS(){return this;},then(resolve){resolve(rows.slice(from,from+limit));},
      };
    },
    countDocuments(filter){assert.deepEqual(filter,{user:id,isRead:false});return {maxTimeMS:()=>43};},
  });
  assert.deepEqual((await get()).body,rows.slice(0,20));
  const result=await get("view=centre&page=2&user=other");
  assert.deepEqual(result.body,{notifications:rows.slice(20,40),unreadCount:43,hasMore:true,page:2});
  assert.equal((await get("view=centre&page=3")).body.hasMore,false);
  assert.equal((await get("view=centre&filter=other")).status,400);
});
test("unread filter and mark all are restricted to the current account across pages",async()=>{
  const scope={user:id,isRead:false};
  const model={
    find(filter){assert.deepEqual(filter,scope);return this;},
    sort(){return this;},skip(){return this;},limit(){return this;},lean(){return this;},maxTimeMS(){return this;},then(resolve){resolve([]);},
    countDocuments(){return {maxTimeMS:()=>0};},
    updateMany(filter,update){assert.deepEqual(filter,scope);assert.deepEqual(update,{$set:{isRead:true}});return {modifiedCount:42};},
  };
  await route("","GET",model)("view=centre&filter=unread");
  assert.equal((await route("read-all/","PUT",model)()).body.updated,42);
});
test("individual reads reject invalid IDs and cannot change another account",async()=>{
  const put=route("[id]/read/","PUT",{findOneAndUpdate(filter){
    assert.deepEqual(filter,{user:id,_id:id});return null;
  }});
  assert.equal((await put("","bad")).status,400);
  assert.equal((await put()).status,404);
});
test("notification links select only known NestMe pages",()=>{
  for(const link of ["/properties/"+id,"/agents/"+id+"/leads","/site-visits","/subscribe","/admin/properties"])
    assert.equal(notificationDestination({link}),link);
  for(const link of ["//other.site","/logout","/api/auth/logout","/%2fother","/properties/../logout","javascript:void(0)",{}])
    assert.equal(notificationDestination({link}),null);
  assert.equal(listingDestination("?next=%2Fnotifications"),"/notifications");
});
