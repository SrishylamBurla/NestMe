import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { canAccessAgentWorkspace, agentPortfolioFilter, agentIncomingLeadFilter, agentInventoryScope, istMonthBounds, manualLeadInput } from "../src/lib/agentAccessRules.js";

const profile = { _id: "000000000000000000000001", user: "000000000000000000000002" };
const owner = { _id: profile.user, role: "agent" };
const other = { _id: "000000000000000000000003", role: "agent" };
test("agent private workspace requires active effective agent role and own profile; active admin can audit", () => {
  assert.equal(canAccessAgentWorkspace(owner, profile), true);
  assert.equal(canAccessAgentWorkspace({ ...owner, role: "user" }, profile), false);
  assert.equal(canAccessAgentWorkspace({ ...owner, accountStatus: "suspended" }, profile), false);
  assert.equal(canAccessAgentWorkspace(other, profile), false);
  assert.equal(canAccessAgentWorkspace(null, profile), false);
  assert.equal(canAccessAgentWorkspace({ ...other, role: "admin" }, profile), true);
  assert.equal(canAccessAgentWorkspace({ ...other, role: "admin", accountStatus: "deleted" }, profile), false);
});
test("agent stats and leads include records owned before subscription", () => {
  const filter = { $or: [{ agent: profile._id }, { owner: profile.user }] };
  assert.deepEqual(agentPortfolioFilter(profile), filter);
  assert.deepEqual(agentIncomingLeadFilter(profile), filter);
});
test("public agent inventory never exposes other owners' unpublished listings", () => {
  for (const viewer of [null, other, { ...other, role: "user" }]) {
    assert.deepEqual(agentInventoryScope(viewer, profile), { filter: {
      ...agentPortfolioFilter(profile), approvalStatus: "approved", listingStatus: "available",
    }, privateFields: false });
  }
  assert.deepEqual(agentInventoryScope(owner, profile), { filter: agentPortfolioFilter(profile), privateFields: true });
});
test("expired agent retains own listings but loses private access to other owners' listings", () => {
  assert.deepEqual(agentInventoryScope({ ...owner, role: "user" }, profile), {
    filter: { $or: [{ owner: profile.user }, { agent: profile._id, approvalStatus: "approved", listingStatus: "available" }] },
    privateFields: false,
  });
});
test("agent stats month boundaries use Indian standard time including year transition", () => {
  const result = istMonthBounds(new Date("2026-12-31T18:30:00Z"));
  assert.equal(result.previous.toISOString(), "2026-11-30T18:30:00.000Z");
  assert.equal(result.current.toISOString(), "2026-12-31T18:30:00.000Z");
  assert.equal(result.next.toISOString(), "2027-01-31T18:30:00.000Z");
});
const manual = { propertyId: profile._id, name: " Test Client ", email: " CLIENT@example.com ", phone: "", message: " Notes " };
test("manual lead accepts validated details, discards forged owner/agent/user and trims fields", () => {
  assert.deepEqual(manualLeadInput({ ...manual, owner: other._id, user: other._id, agent: other._id }), {
    propertyId: profile._id, name: "Test Client", email: "client@example.com", phone: undefined, message: "Notes",
  });
  assert.equal(manualLeadInput({ ...manual, email: "", phone: "+91 9999999999" }).phone, "+91 9999999999");
});
test("manual lead rejects invalid property, absent name/contact, malformed and oversized details", () => {
  for (const patch of [{ propertyId: {} }, { name: " " }, { email: "", phone: "" }, { email: "wrong" }, { phone: "abc" }, { message: "x".repeat(2001) }]) {
    assert.throws(() => manualLeadInput({ ...manual, ...patch }));
  }
});
test("restored routes export real Next App Router handlers", () => {
  const routes = {
    "agents/[agentId]": ["GET", "POST"],
    "agents/[agentId]/appointments": ["GET"],
    "agents/[agentId]/dashboard": ["GET"],
    "agents/[agentId]/enquiries": ["GET"],
    "agents/[agentId]/leads": ["GET", "POST"],
    "agents/[agentId]/properties": ["GET"],
    "agents/[agentId]/stats": ["GET"],
    "properties/[id]/media": ["PUT"],
    "properties/locality-insights": ["GET"],
    "properties/recommended": ["GET"],
  };
  for (const [path, methods] of Object.entries(routes)) {
    const source = readFileSync(new URL("../src/app/api/" + path + "/route.js", import.meta.url), "utf8");
    for (const method of methods) assert.match(source, new RegExp("export\\s+(?:async\\s+function|const)\\s+" + method + "\\b"), path);
  }
});
