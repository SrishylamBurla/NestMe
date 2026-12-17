import test from "node:test";
import assert from "node:assert/strict";
import { availableHomeListings, homeListingActions } from "../src/lib/homeDiscovery.js";

test("home displays only approved and available properties", () => {
  assert.deepEqual(availableHomeListings([null, {approvalStatus:"pending",listingStatus:"available"}, {approvalStatus:"approved",listingStatus:"sold"}]), []);
  assert.deepEqual(availableHomeListings(undefined), []);
});
test("ordinary owner and agent listings remain in the same chronological order", () => {
  const make = (id,agent) => ({_id:id,approvalStatus:"approved",listingStatus:"available",agent});
  const listings = [make("1",null),make("2",{verified:true}),make("3",null),make("4",{verified:false})];
  assert.deepEqual(availableHomeListings(listings).map(p=>p._id),["1","2","3","4"]);
});
test("guest listing action opens the guarded add page and plan sign-in preserves intent", () => {
  assert.equal(homeListingActions(null).owner.href,"/add-property");
  assert.equal(homeListingActions(null).agent.href,"/login?next=%2Fsubscribe");
});
test("standard accounts link to existing add-property page and upgrade plans", () => {
  const actions = homeListingActions({role:"user"});
  assert.equal(actions.owner.href,"/add-property");
  assert.equal(actions.agent.href,"/subscribe");
});
test("agents keep their existing add-property and dashboard links", () => {
  const id = "000000000000000000000001";
  const actions = homeListingActions({role:"agent",agentProfileId:id});
  assert.equal(actions.owner.href,"/add-property");
  assert.equal(actions.agent.href,`/agents/${id}/dashboard`);
  assert.equal(homeListingActions({role:"agent"}).agent.href,"/me");
  assert.equal(homeListingActions({role:"agent",agentProfileId:"bad/id"}).agent.href,"/me");
});
test("admin is directed to agent management, not an agent purchase", () => {
  assert.equal(homeListingActions({role:"admin"}).agent.href,"/admin/agents");
});

test("full standard accounts can manage their property and see subscription options", () => {
  const actions = homeListingActions({role:"user"},{role:"user",count:1,canPost:false});
  assert.equal(actions.owner.href,"/my-properties");
  assert.equal(actions.agent.href,"/subscribe");
});
test("expired agent's stale profile cannot override server-resolved listing role", () => {
  const actions = homeListingActions({role:"agent",agentProfileId:"000000000000000000000001"},{role:"user",canPost:false});
  assert.equal(actions.owner.href,"/my-properties");
  assert.equal(actions.agent.href,"/subscribe");
});
