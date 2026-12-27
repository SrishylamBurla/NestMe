const serverOnly = /SECRET|PRIVATE_KEY|PASSWORD|MONGO_URI|DATABASE_URL|EMAIL_PASS|ACCESS_TOKEN|OPENAI_API_KEY|JWT|TOTP|CRON|SERVICE_ACCOUNT/i;
const secretKeys = ["MONGO_URI","JWT_SECRET","CRON_SECRET","RAZORPAY_KEY_SECRET","RAZORPAY_WEBHOOK_SECRET","STRIPE_SECRET_KEY","STRIPE_WEBHOOK_SECRET","EMAIL_PASS","CLOUDINARY_API_SECRET","FIREBASE_PRIVATE_KEY","OPENAI_API_KEY"];
export function schedulerProblems(config, external = "") {
  const jobs = ["subscription-reminders","property-alerts","lead-follow-reminders"];
  const declared = new Set((Array.isArray(config?.crons) ? config.crons : [])
    .filter(c => typeof c?.schedule === "string" && c.schedule.trim().split(/\s+/).length === 5)
    .map(c => c.path));
  const outside = new Set(String(external || "").split(",").map(x => x.trim()).filter(Boolean));
  return jobs.filter(name => !declared.has("/api/cron/" + name) && !outside.has(name))
    .map(name => "Scheduler not declared: " + name);
}
export function launchProblems(env) {
  const issues = [];
  const required = [
    "EMAIL_USER",
    "EMAIL_PASS",
    "CLOUDINARY_CLOUD_NAME",
    "CLOUDINARY_API_KEY",
    "CLOUDINARY_API_SECRET",
    "FIREBASE_PROJECT_ID",
    "FIREBASE_CLIENT_EMAIL",
    "FIREBASE_PRIVATE_KEY",
  ];
  for (const key of required)
    if (!env[key]?.trim()) issues.push(key + " is missing");
  if (
    (env.CRON_SECRET?.trim().length || 0) < 24 ||
    env.CRON_SECRET !== env.CRON_SECRET?.trim()
  )
    issues.push(
      "Set CRON_SECRET to at least 24 characters without surrounding whitespace",
    );
  if (env.CRON_SECRET && env.CRON_SECRET === env.JWT_SECRET)
    issues.push("Use a separate CRON_SECRET");
  if (!/^rzp_live_\w+$/.test(env.RAZORPAY_KEY_ID || ""))
    issues.push("Check Razorpay live mode");
  if (env.STRIPE_SECRET_KEY || env.STRIPE_WEBHOOK_SECRET) {
    if (
      !/^(sk|rk)_live_/.test(env.STRIPE_SECRET_KEY || "") ||
      !env.STRIPE_WEBHOOK_SECRET?.startsWith("whsec_")
    )
      issues.push("Check optional Stripe live mode and webhook configuration");
  }
  if (env.NESTME_NOINDEX === "true") issues.push("Public indexing disabled");
  if (env.NESTME_JOB_MAX_AGE_HOURS !== undefined) {
    const v = Number(env.NESTME_JOB_MAX_AGE_HOURS);
    if (!(v >= 0.05 && v <= 168))
      issues.push("NESTME_JOB_MAX_AGE_HOURS must be between 0.05 and 168");
  }
  try {
    const app = new URL(env.NEXT_PUBLIC_APP_URL);
    const site = new URL(env.NESTME_SITE_URL || "https://www.nestme.in");
    if (
      [app, site].some(
        (u) =>
          u.protocol !== "https:" ||
          u.username ||
          u.password ||
          u.pathname !== "/" ||
          u.search ||
          u.hash ||
          ["localhost", "127.0.0.1", "[::1]"].includes(u.hostname),
      ) ||
      app.origin !== site.origin
    )
      throw Error();
  } catch {
    issues.push(
      "Use matching public HTTPS origins for NEXT_PUBLIC_APP_URL and NESTME_SITE_URL",
    );
  }
  const privateValues = new Set([...secretKeys, ...Object.keys(env).filter(k=>k.startsWith("NESTME_TOTP_"))]
    .map(key=>env[key]).filter(v=>typeof v==="string" && v.length>=8));
  if (env.NESTME_LEAD_FOLLOW_PUSH !== undefined && !["true","false"].includes(env.NESTME_LEAD_FOLLOW_PUSH))
    issues.push("NESTME_LEAD_FOLLOW_PUSH must be true or false");
  for (const [key, value] of Object.entries(env)) {
    if (!key.startsWith("NEXT_PUBLIC_") || !value) continue;
    if (
      serverOnly.test(key) || privateValues.has(value)
    )
      issues.push("Remove server-only value from " + key);
  }
  return issues;
}
export function missingIndexes(indexes) {
  const requirements = [
    ["paymentorders", "paymentKey", (i) => i.unique && i.sparse],
    ["apiratelimits", "expiresAt", (i) => i.expireAfterSeconds === 0],
    ["alertprofiles", "user", (i) => i.unique],
    ["savedsearches", "user,slot", (i) => i.unique],
    ["shortlists", "user,slot", (i) => i.unique],
    [
      "listingreports",
      "property,reporter",
      (i) => i.unique && i.partialFilterExpression?.status === "open",
    ],
    [
      "notifications",
      "user,alertKey",
      (i) =>
        i.unique &&
        ["string", 2].includes(i.partialFilterExpression?.alertKey?.$type),
    ],
    [
      "sitevisits",
      "host,startsAt",
      (i) => i.unique && i.partialFilterExpression?.status === "confirmed",
    ],
    [
      "sitevisits",
      "buyer,startsAt",
      (i) => i.unique && i.partialFilterExpression?.status === "confirmed",
    ],
    ["leads", "plan.reminder.state,plan.due,_id", (i) => !i.sparse && !i.partialFilterExpression],
    ["subscriptions", "user,status,endDate", (i) => i.key.endDate === -1],
    ["renewaldeliveries", "state,dueAt", () => true],
    [
      "renewaldeliveries",
      "createdAt",
      (i) => i.expireAfterSeconds === 90 * 86400,
    ],
  ];
  return requirements
    .filter(
      ([name, keys, match]) =>
        !(indexes[name] || []).some(
          (i) =>
            Object.keys(i.key).join(",") === keys &&
            Object.entries(i.key).every(([key,v]) => v === (name === "subscriptions" && key === "endDate" ? -1 : 1)) &&
            match(i),
        ),
    )
    .map(([name, keys]) => name + " (" + keys + ")");
}
