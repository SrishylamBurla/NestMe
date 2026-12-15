# NestMe Signature — production hardening release candidate

This project is based on NestMe_Web_Final_Signature_Theme.zip, not a fresh rewrite. It includes all previous discovery phases, homepage, and signature colours. Web and React Native share the existing Next.js API and MongoDB database (irealestate). Mobile source is not included.

## 1. Install and verify on a staging database

1. Extract into a new directory; back up your old project and database. Restore .env and .env.local from your own environment. Never copy secrets into public assets or git.
2. Set NEXT_PUBLIC_SITE_URL to the canonical deployed HTTPS origin (choose apex or www consistently). Set NEXT_PUBLIC_APP_URL for payment redirects.
3. Use Node 22, run `npm ci`, `npm test`, `node scripts/create-property-alert-indexes.mjs`, then `npm run build`. Start with `npm run dev` for the custom Socket.IO server; run `npm start` to test the built Next.js app without the custom server.
4. In another terminal run `node scripts/smoke-production.mjs` (default localhost:3000; set SMOKE_BASE_URL for staging). This checks public metadata/map routes and selected anonymous access denials. It does not test signed-in workflows.
5. Test all existing roles with separate accounts, including Google, phone, email, OTP/password reset, listing add/edit, lead/contact, notifications, media, appointments and admin approvals. Test two different users and verify neither can access the other's records. Run a sandbox payment and repeat its verification, confirm that only one subscription extension occurs. Check desktop/mobile accessibility, SEO metadata and map interactions.

## 2. Security and compatibility notes — read before deployment

- The original login/admin/payment implementation had important authorization gaps. New Google and phone login require a genuine Firebase ID token (JSON {idToken}); legacy unsigned Google GET and OAuth callback are retired. Web login callers are updated. Google mobile continues to use the separately verified Google ID token endpoint. Unauthenticated phone-number-only clients must be updated before rollout; do not restore the insecure flow for compatibility. Phone login no longer links accounts using an unverified email. Firebase Admin service-account credentials are required for web Firebase sign-in. Use matching Firebase project and keep secrets in server env vars.
- Public registration always creates a normal user. Agent access follows verified paid activation; admins must be provisioned by a trusted administrator. Existing accounts, admin roles and historical payments must be audited; rotate JWT_SECRET and invalidate existing sessions before switching a potentially affected production service. Rotation requires all users to log in again.
- Selected admin routes, notifications, support upload, saved status and socket room membership enforce ownership/role checks. Rate windows are shared via MongoDB and have a TTL index. Identifier limits are applied to selected authentication endpoints; additional IP limits use Vercel's platform header only on Vercel. Add edge/WAF controls for non-Vercel deployments. This is not a complete security audit, penetration test, or global rate limiter. Upload accepts JPEG/PNG/WebP/PDF with size/magic-byte checks; malware scanning remains a deployment task.
- Payment verification binds captured Razorpay payments or paid Stripe sessions to the authenticated purchaser, expected plan, amount and currency. New payment receipts and transaction-based activation prevent duplicate extensions on retry. MongoDB replica set/transactions are required. Existing orders or Stripe sessions started before this version may fail verification; reconcile old payments manually with provider dashboards before rollout. New Stripe checkout metadata is versioned. Existing published prices are preserved (Razorpay ₹999, current Stripe checkout US$12); verify these commercial prices and tax treatment. Direct unpaid subscription POST now returns 402. Stripe webhook requires STRIPE_WEBHOOK_SECRET. Do not enable live checkout until sandbox tests pass. No provider credentials or live payment tests were available.
- Existing JWT bearer consumers should use Authorization: Bearer token; cookie auth remains for web. Legacy mobile socket clients must send a valid JWT in handshake auth.token or a valid cookie. Socket.IO joins only the authenticated user's room; arbitrary client relay is removed. Vercel functions do not host a persistent Socket.IO server; run the custom server on an appropriate persistent Node host and set NEXT_PUBLIC_SOCKET_URL or use polling/REST. Verify support realtime separately.
- Static checks do not establish runtime correctness. No live DB, Firebase, payment or browser checks have been performed. Legacy endpoints not reviewed here require further audit. The full production build needs installed dependencies.

## 3. SEO and performance

- Root metadata, dynamic property metadata and canonical URLs, social cards and JSON-LD, /sitemap.xml (up to 45,000 public available approved listings), /robots.txt and noindex headers for personal/admin/API routes. Verify canonical domain and Search Console ownership. For very large inventories, split the sitemap. Private pages are protected by authentication, not robots.txt.
- Indexes for common map/list queries, analytics, notifications, TTL rate windows; bounded property pagination and literal search, and removal of view-counter writes from property metadata. No broad image migration or measured Lighthouse improvement is claimed.
- Root loading, error and not-found components reuse signature colours. Individual legacy pages still need real browser and accessibility checks.

## 4. Business analytics

GET /api/business-analytics uses the authenticated user's current DB role. Admin sees platform aggregates; agent sees own assigned listings/leads and hosted visits. Six months of monthly created leads and visit requests (IST), status counts, cumulative recorded views, top properties and closed-lead percentage. Closed leads are not proven sales, and counts are not unique visitors. Admin and agent dashboards share the responsive analytics component. The legacy /api/admin/stats shape remains for other clients; its subscription-price sum is not audited revenue.

## 5. Scheduled notifications

- Create indexes first. Configure CRON_SECRET with at least 24 random characters in the host environment. Use `Authorization: Bearer $CRON_SECRET` with GET /api/cron/property-alerts.
- Copy/merge deployment/vercel.cron.example.json into vercel.json only if your deployment plan supports every 15-minute cron jobs. Otherwise use a suitable external scheduler with secure secret management. Schedule choice must match plan limits and actual demand. Worker checks up to 10 due profiles per invocation within a soft time budget and up to 100 confirmed reminders; tune based on load. This is not guaranteed exact-time delivery.
- Local saved search manual checks remain available. In-app alerts and reminders are durable. Set NESTME_PUSH_ALERTS=true only after configuring Firebase Admin and verifying device consent and registration in your app. New alerts enqueue best-effort FCM sends; old notifications are not backfilled. Pending messages older than 24h are skipped; each notification is claimed once before send, so process interruption may lose a push attempt (in-app notification remains). No SMS or email alerts are added here. Firebase mobile display and delivery must be tested with the actual React Native project.
- Check scheduler logs, failure counts and latency. A 60-second maxDuration is requested, not a guarantee across hosting plans.

## 6. Release gate

Before deploying, audit accounts and historical payments, rotate potentially compromised signing secrets, restore secrets from trusted sources, validate provider sandbox payments and all login methods, run a production build, smoke tests, browser tests, database index creation and API authorization checks. Then configure the scheduler, Search Console and monitoring. Set up error reporting (not included as a third-party integration); use server logs and alerting until then. Deploy staging first and preserve rollback backups. Do not treat this release as security-certified or production-tested.

## References

Next.js 15 metadata: https://nextjs.org/docs/15/app/api-reference/functions/generate-metadata
Firebase Admin token verification: https://firebase.google.com/docs/auth/admin/verify-id-tokens
Vercel Cron Jobs: https://vercel.com/docs/cron-jobs
