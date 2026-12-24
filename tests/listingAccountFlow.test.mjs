import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { listingAccessFor, listingAllowed } from "../src/lib/securityRules.js";
import { listingDestination, authIntentHref, isListingDraftDirty } from "../src/lib/listingNavigation.js";
import { clearSessionCookie, sessionCookie } from "../src/lib/sessionIdentity.js";
import { completeSignOut } from "../src/lib/signOutFlow.js";

test("free listing allowance agrees with transactional creation rule", () => {
  for (const count of [0, 1, 2, 100]) {
    const user = { role: "user", accountStatus: "active" };
    const access = listingAccessFor(user, count);
    assert.equal(access.count, count);
    assert.equal(access.limit, 1);
    assert.equal(access.remaining, count === 0 ? 1 : 0);
    assert.equal(access.canPost, listingAllowed(user, null, count));
  }
});
test("active agents have no listing-count cap, expired agents use the free allowance", () => {
  for (const count of [0, 1, 3, 500]) {
    assert.deepEqual(listingAccessFor({ role: "agent" }, count), { role:"agent",count,limit:null,remaining:null,canPost:true });
    assert.equal(listingAccessFor({ role: "user" }, count).canPost, count === 0);
  }
  assert.equal(listingAccessFor({role:"admin"},500).canPost,true);
  assert.equal(listingAccessFor({role:"user",accountStatus:"suspended"},0).canPost,false);
});
test("auth return paths preserve listing and subscription intent without open redirects", () => {
  assert.equal(listingDestination("?next=%2Fadd-property"), "/add-property");
  assert.equal(listingDestination("?next=%2Fsubscribe"), "/subscribe");
  for (const next of ["https://bad.example","//bad.example","/admin","/add-property?x=1","javascript:alert(1)"]) {
    assert.equal(listingDestination("?" + new URLSearchParams({next})), "/");
  }
  assert.equal(authIntentHref("/register","?next=%2Fadd-property"),"/register?next=%2Fadd-property");
  assert.equal(authIntentHref("/login",""),"/login");
});
test("only modified property drafts require a discard confirmation", () => {
  const initial = {title:"",beds:2,amenities:[],lat:"",lng:""};
  assert.equal(isListingDraftDirty({...initial},initial,"sale",0),false);
  assert.equal(isListingDraftDirty({...initial,title:"House"},initial,"sale",0),true);
  assert.equal(isListingDraftDirty({...initial,amenities:["gym"]},initial,"sale",0),true);
  assert.equal(isListingDraftDirty({...initial,lat:17.45},initial,"sale",0),true);
  assert.equal(isListingDraftDirty({...initial},initial,"rent",0),true);
  assert.equal(isListingDraftDirty({...initial},initial,"sale",1),true);
  assert.equal(isListingDraftDirty({...initial,amenities:[]},initial,"sale",0),false);
});
test("sign-out expires the same cookie path and attributes as sign-in", () => {
  const captured=[];
  const response={cookies:{set:(...args)=>captured.push(args)}};
  assert.equal(sessionCookie(response,"token"),response);
  assert.equal(clearSessionCookie(response),response);
  assert.equal(captured[0][0],"token");
  assert.equal(captured[1][0],"token");
  assert.equal(captured[1][1],"");
  for (const key of ["path","httpOnly","secure","sameSite"]) assert.equal(captured[0][2][key],captured[1][2][key]);
  assert.equal(captured[1][2].maxAge,0);
  assert.equal(+captured[1][2].expires,0);
});
test("successful logout waits for cookie removal and cache clearing before navigation", async () => {
  const events=[];
  let resolveRequest;
  const request = new Promise(resolve=>{resolveRequest=resolve;});
  const done = completeSignOut({request:()=>request.then(()=>events.push("server")),clearClient:()=>events.push("clear"),navigate:()=>events.push("navigate")});
  assert.deepEqual(events,[]);
  resolveRequest();
  await done;
  assert.deepEqual(events,["server","clear","navigate"]);
});
test("failed logout does not navigate or falsely clear the session", async () => {
  const events=[];
  await assert.rejects(completeSignOut({
    request:async()=>{throw new Error("network failure");},
    clearClient:()=>events.push("clear"),
    navigate:()=>events.push("navigate"),
  }),/network failure/);
  assert.deepEqual(events,[]);
});
test("release wiring: direct list link, scoped quota route and one discard dialog", () => {
  const read = name => readFileSync(new URL("../"+name,import.meta.url),"utf8");
  assert.match(read("src/app/HomeClient.jsx"), /href="\/add-property" className=\{styles\.navPost\}/);
  assert.match(read("src/app/api/properties/listing-access/route.js"), /protectedRoute/);
  assert.match(read("src/app/api/properties/listing-access/route.js"), /countDocuments\(\{ owner: user\._id \}\)/);
  const form = read("src/app/add-property/page.jsx");
  assert.equal((form.match(/\.showModal\(/g)||[]).length,1);
  assert.doesNotMatch(form,/router\.back\(/);
  assert.match(form,/submitting\.current/);
  assert.doesNotMatch(read("src/components/agent/QuickActions.jsx"),/pendingCount\s*>=\s*3/);
});
