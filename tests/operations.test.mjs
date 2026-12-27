import test from "node:test";
import assert from "node:assert/strict";
import {
  alertBatch,
  jobState,
  jobResult,
  maxAgeHours,
} from "../src/lib/operations.js";
import { observedJob } from "../src/lib/jobMonitor.js";
import { launchProblems, missingIndexes, schedulerProblems } from "../scripts/launch-checks.mjs";

test("alerts drain eligible accounts and stop on empty, deadline or batch cap", async () => {
  let calls = 0;
  assert.deepEqual(
    await alertBatch(
      async () => ({ checked: ++calls < 4 }),
      10,
      20,
      () => 0,
    ),
    { processed: 3, checked: true, more: false },
  );
  assert.equal(calls, 4);
  assert.deepEqual(
    await alertBatch(
      async () => ({ checked: true }),
      10,
      2,
      () => 0,
    ),
    { processed: 2, checked: true, more: true },
  );
  assert.deepEqual(
    await alertBatch(
      () => assert.fail(),
      10,
      20,
      () => 10,
    ),
    { processed: 0, checked: false, more: true },
  );
});
test("job reporting separates processing and delivery failures and never copies user data", () => {
  const row = jobResult({
    processed: 9,
    recipient: "private",
    delivery: { failed: 2, accepted: 3, more: true },
    visitReminders: { failed: 1 },
  });
  assert.equal(row.status, "failed");
  assert.equal(row.failed, 3);
  assert.equal(row.accepted, 3);
  assert.equal(row.recipient, undefined);
  assert.equal(jobResult({ delivery: { retry: 1 } }).status, "attention");
  assert.equal(jobResult({ more: true }).status, "attention");
  assert.equal(jobResult({ processed: 0 }).status, "ok");
});
test("overdue and interrupted work are distinct from an empty queue", () => {
  const row = { startedAt: new Date(1000), status: "ok" };
  assert.equal(jobState(row, 2000), "ok");
  assert.equal(jobState(null), "unseen");
  assert.equal(jobState(row, 4000000, 1), "overdue");
  assert.equal(jobState({ ...row, status: "running" }, 200000), "interrupted");
  assert.equal(maxAgeHours(-1), 26);
});
test("late completion cannot overwrite a newer run and errors remain visible", async () => {
  let row;
  const db = {
    collection() {
      return {
        async replaceOne(filter, doc) {
          row = doc;
        },
        async updateOne(filter, update) {
          if (filter.runId === row.runId) Object.assign(row, update.$set);
        },
      };
    },
  };
  await observedJob(db, "property-alerts", async () => {
    await observedJob(db, "property-alerts", async () => ({ processed: 5 }));
    return { processed: 1 };
  });
  assert.equal(row.processed, 5);
  await assert.rejects(() =>
    observedJob(db, "property-alerts", async () => {
      throw Error("private failure");
    }),
  );
  assert.equal(row.status, "failed");
  assert.ok(!JSON.stringify(row).includes("private failure"));
});
test("launch check flags staging keys and secret exposure without printing values", () => {
  const problems = launchProblems({
    NEXT_PUBLIC_EMAIL_PASS: "example-secret-value",
    NEXT_PUBLIC_APP_URL: "http://localhost:3000",
    RAZORPAY_KEY_ID: "rzp_test_sample",
  });
  assert.ok(problems.some((p) => p.includes("NEXT_PUBLIC_EMAIL_PASS")));
  assert.ok(!problems.join(" ").includes("example-secret-value"));
  assert.ok(problems.some((p) => p.includes("Razorpay")));
  assert.ok(problems.some((p) => p.includes("HTTPS")));
});
test("required unique, TTL and partial indexes agree with NestMe model definitions", async () => {
  const catalog = {};
  for (const name of [
    "PaymentOrder",
    "ApiRateLimit",
    "AlertProfile",
    "SavedSearch",
    "Shortlist",
    "ListingReport",
    "Notification",
    "SiteVisit",
    "RenewalDelivery",
    "Lead",
    "Subscription",
  ]) {
    const { default: model } = await import("../src/models/" + name + ".js");
    catalog[model.collection.name] = model.schema
      .indexes()
      .map(([key, options]) => ({ key, ...options }));
  }
  assert.deepEqual(missingIndexes(catalog), []);
  delete catalog.paymentorders;
  catalog.listingreports = [
    { key: { property: 1, reporter: 1 }, unique: true },
  ];
  assert.equal(missingIndexes(catalog).length, 2);
});

test("launch preflight detects private values even under otherwise public aliases",()=>{
 const secret="test-secret-value-never-print";
 const problems=launchProblems({JWT_SECRET:secret,NEXT_PUBLIC_WIDGET:secret,NEXT_PUBLIC_CRON_TOKEN:"sample",NESTME_LEAD_FOLLOW_PUSH:"yes"});
 assert.ok(problems.some(x=>x.includes("NEXT_PUBLIC_WIDGET")));
 assert.ok(problems.some(x=>x.includes("NEXT_PUBLIC_CRON_TOKEN")));
 assert.ok(problems.some(x=>x.includes("NESTME_LEAD_FOLLOW_PUSH")));
 assert.ok(!problems.join(" ").includes(secret));
});
test("scheduler declarations require all three jobs and external declarations are explicit",()=>{
 const config={crons:[{path:"/api/cron/subscription-reminders",schedule:"30 3 * * *"}]};
 assert.deepEqual(schedulerProblems(config),["Scheduler not declared: property-alerts","Scheduler not declared: lead-follow-reminders"]);
 assert.deepEqual(schedulerProblems(config,"property-alerts,lead-follow-reminders"),[]);
 assert.equal(schedulerProblems({crons:[{path:"/api/cron/lead-follow-reminders",schedule:"invalid"}]},"").length,3);
});
