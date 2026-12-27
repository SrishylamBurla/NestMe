import { test } from "node:test";
import assert from "node:assert/strict";
import { followChange, parseFollowTime, visiblePlan, followRevisionFilter } from "../src/lib/leadFollow.js";
import Lead from "../src/models/Lead.js";

const now = new Date("2026-12-27T00:00:00Z");
const lead = { status: "new" };
const input = (action, extra = {}) => ({ action, revision: 0, previousStatus: "new", ...extra });

test("legacy lead gets an empty plan and private schema projection", () => {
  assert.deepEqual(visiblePlan(undefined), { due: null, revision: 0, history: [] });
  assert.equal(Lead.schema.path("plan").options.select, false);
  const publicQuery = Lead.find();
  publicQuery._applyPaths();
  assert.equal(publicQuery.projection().plan, 0);
  const privateQuery = Lead.find().select("_id status +plan");
  privateQuery._applyPaths();
  assert.equal(privateQuery.projection().plan, 1);
});
test("IST scheduling is independent of server timezone", () => {
  const result = followChange(lead, input("schedule", { when: "2026-12-27T12:00", note: "Call buyer" }), now);
  assert.equal(result.plan.due.toISOString(), "2026-12-27T06:30:00.000Z");
  assert.equal(result.plan.revision, 1);
  assert.equal(result.plan.history[0].note, "Call buyer");
  for (const when of ["2026-02-30T12:00", "2026-12-27T00:00", "2028-01-01T00:00", "2026-12-27T12:00Z", "2026-12-27T25:00"])
    assert.throws(() => parseFollowTime(when, now));
});
test("stale or invalid revisions and unsupported actions are rejected", () => {
  assert.throws(() => followChange(lead, input("note", { revision: 1, note: "x" }), now), { status: 409 });
  assert.throws(() => followChange(lead, input("note", { previousStatus: "closed", note: "x" }), now), { status: 409 });
  assert.throws(() => followChange(lead, input("note", { note: " ".repeat(2) }), now));
  assert.throws(() => followChange(lead, input("note", { note: "a".repeat(501) }), now));
  assert.throws(() => followChange(lead, input("unknown"), now));
  assert.deepEqual(followRevisionFilter(1), { "plan.revision": 1 });
  assert.equal(followRevisionFilter(0).$or.length, 2);
});
test("completion, cancellation and closing clear due without destroying history", () => {
  const initial = followChange(lead, input("schedule", { when: "2026-12-27T12:00" }), now);
  for (const action of ["complete", "cancel", "status"]) {
    const result = followChange(initial, input(action, { revision: 1, status: "closed" }), now);
    assert.equal(result.plan.due, null);
    assert.equal(result.plan.history.length, 2);
    assert.equal(result.plan.revision, 2);
  }
  assert.throws(() => followChange({ status: "closed" }, input("schedule", { previousStatus: "closed", when: "2026-12-27T12:00" }), now));
});
test("activity history is bounded and identical statuses are no-ops", () => {
  const old = { status: "new", plan: { revision: 100, history: Array(100).fill({ action: "note", note: "old", at: now }) } };
  const result = followChange(old, input("note", { revision: 100, note: "new" }), now);
  assert.equal(result.plan.history.length, 100);
  assert.equal(result.plan.history.at(-1).note, "new");
  assert.equal(followChange(lead, input("status", { status: "new" }), now).unchanged, true);
});
