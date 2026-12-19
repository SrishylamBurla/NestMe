import test from "node:test";
import assert from "node:assert/strict";
import { accountDestinations, activeMobileNavKey, agentWorkspace, hasMobileNavigation, mobileNavItems } from "../src/lib/mobileNavigation.js";

const owner={role:"user",_id:"000000000000000000000001"};
const agent={role:"agent",agentProfileId:"000000000000000000000002"};
const workspace="/agents/"+agent.agentProfileId;
const admin={role:"admin"};

test("standard and subscribed accounts retain one central listing action and one account entry",()=>{
  assert.deepEqual(mobileNavItems(owner).map(x=>x.key),["home","listings","post","leads","account"]);
  assert.deepEqual(mobileNavItems(agent).map(x=>x.key),["home","dashboard","post","leads","account"]);
  for(const user of [owner,agent]) {
    const items=mobileNavItems(user);
    assert.equal(items.find(x=>x.key==="post").href,"/add-property");
    assert.equal(items.filter(x=>x.key==="account").length,1);
  }
  assert.equal(mobileNavItems(agent)[1].href,workspace+"/dashboard");
  assert.equal(mobileNavItems(agent)[3].href,workspace+"/leads");
  assert.equal(mobileNavItems(admin).some(x=>x.key==="post"),false);
});

test("one route policy on home, discovery and the authenticated account's workspace",()=>{
  for(const route of ["/","/rental-finder","/explore","/saved","/me","/my-properties","/my-leads"]) {
    assert.equal(hasMobileNavigation(route,owner),true,route);
    assert.equal(hasMobileNavigation(route,agent),true,route);
    assert.equal(hasMobileNavigation(route,null),false,route);
  }
  for(const section of ["dashboard","properties","leads","enquiries","appointments"]) {
    const route=workspace+"/"+section;
    assert.equal(hasMobileNavigation(route,agent),true,route);
    assert.equal(hasMobileNavigation(route,owner),false,route);
  }
  assert.equal(hasMobileNavigation("/agents/000000000000000000000003/dashboard",agent),false);
  assert.equal(hasMobileNavigation(workspace+"/dashboard",{role:"agent",agentProfileId:"bad"}),false);
  assert.equal(agentWorkspace(owner),null);
});

test("posting/editing and property details keep their own controls, not a fixed navigation bar",()=>{
  for(const route of ["/add-property","/properties/123","/me/edit","/checkout","/subscribe","/admin/dashboard",workspace+"/properties/123",workspace+"/properties/123/edit","/login"]) {
    assert.equal(hasMobileNavigation(route,agent),false,route);
  }
});

test("agent dashboard and listings highlight the workspace; leads and profile remain distinct",()=>{
  assert.equal(activeMobileNavKey("/",agent),"home");
  assert.equal(activeMobileNavKey(workspace+"/dashboard",agent),"dashboard");
  assert.equal(activeMobileNavKey(workspace+"/properties",agent),"dashboard");
  assert.equal(activeMobileNavKey(workspace+"/leads",agent),"leads");
  assert.equal(activeMobileNavKey("/me",agent),"account");
  assert.equal(activeMobileNavKey("/my-properties",owner),"listings");
});

test("shared account menu keeps access to listings, profile, discovery tools and subscriptions",()=>{
  const links=accountDestinations(agent).flat();
  const hrefs=links.map(x=>x[2]);
  for(const href of [workspace+"/dashboard",workspace+"/properties",workspace+"/leads","/me","/subscribe","/saved","/saved-searches","/shortlists","/site-visits","/compare","/my-enquiries"]) assert.ok(hrefs.includes(href),href);
  assert.equal(new Set(hrefs).size, hrefs.length);
});
