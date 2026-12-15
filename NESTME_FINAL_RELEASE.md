# NestMe Web — consolidated release

This is a complete source project assembled from NestMe_Web_Complete.zip and the Phase 2, 3 and 4 updates, with new comparison, shortlist, site visit, locality statistics, UI and deployment-readiness work. It uses the existing Next.js backend and MongoDB database (`irealestate`). The original 380 MB upload could not be opened in this runtime; the previously delivered complete web project was the baseline. Any local changes made since the earlier ZIPs are not present unless merged by you. No React Native source is included.

## Setup (existing project or fresh directory)
1. Commit or back up your existing project. Extract this archive into a fresh folder. Copy your existing `.env` and `.env.local` and any privately managed Firebase service account file from your working project; do not commit or upload secrets. `.env.example` lists variable names, not actual credentials. Existing client Firebase config is retained.
2. Use the same Node version as your deployed project (Node 22 was used for unit tests). Run `npm ci`.
3. Run `npm test` (or `node --test tests/*.test.mjs`).
4. Point at a development/staging database first. Run `node scripts/create-property-alert-indexes.mjs`. This creates indexes without dropping others. Required uniqueness indexes must succeed before enabling shared collections and visits. Existing data may require review if index creation fails.
5. `npm run dev`. Verify `/explore`, `/compare`, `/shortlists`, `/site-visits`, `/locality-insights`, `/saved-searches`, `/saved`, `/admin/property-quality`, and normal property details, login, agent and admin functions.
6. `npm run build`. Then `npm start`. Check browser console and network errors. Do not deploy until all acceptance tests pass.
7. Deploy to your existing Vercel project after checking the environment variables, domains and database configuration. Vercel's Next.js deployment does not run the custom long-lived Socket.IO server; use your existing separately hosted socket service if needed. New alert/visit features persist notifications in MongoDB and do not require sockets for basic functionality.

## Phase status
1. Map search, location validation, price consistency, admin quality page — integrated.
2. Multi-locality search, clustering, compact list — integrated. Suggestions use mapped NestMe listings, not universal Google Places.
3. Details/gallery, optional floor plan and tour links, EMI estimate, directions, review fixes — integrated. Existing enquiries still use existing lead flow.
4. Saved search, in-app price/new matching alerts, rule-based recommendations — integrated. Scheduler is required for unattended alert delivery.
5. Compare up to 4 available listings (local browser selection, public compare API), 10 private named shortlists per user, 20 properties per shortlist, sharing by unguessable read-only link. Create/replace rotates link; revoke disables access; public response contains only current public property summaries. Share links are bearer links: anyone holding one may read it. Keep private unless intended to share. No collaborative editing. Browser comparison selection is non-personal listing IDs; separate from logged-in private shortlists.
6. Site visits — authenticated buyer/host flow, future IST half-hour slots, confirm, decline, cancel, reschedule by buyer, complete by host. Host is assigned agent's user or property owner at request time. Unique indexes prevent confirmed overlapping host/buyer start times and duplicate active requests for same property/slot. Notifications are best-effort in-app; confirmed visits get a reminder on the scheduler within 24h. These are new SiteVisit records; legacy lead-based visit requests/Appointment records are not migrated or removed. Visit page is a separate workflow, not a new lead. No automatic email, SMS, push, calendar sync or host availability calendar. Manually cancel/rebook if a listing's host changes. Existing lead APIs retained.
7. City/locality insights — actual current approved available NestMe asking prices, grouped by purpose and property type, optional address substring locality; no external valuation, transaction or historical data. Capped sample of 1,000 most recently identified listings; UI hides price summaries below 5 usable listings. Nearby amenities/directions open Google Maps; no invented distances. Address text may be inconsistent; correct data through admin.
8. UI improvements — responsive map and property details from prior releases; compact compare/shortlists/visits/insights pages, navigation links, keyboard focus, reduced-motion styles, system font (avoids build-time Google Fonts fetch), two legacy broken imports fixed. Not a page-by-page redesign of every legacy admin/auth/payment screen. Actual visual QA still required.
9. Production readiness — indexes, shared DB connection promise, limited legacy endpoint authorization corrections, security headers, PWA runtime caching restricted to static files (API network-only; old generated service worker assets removed and regenerated by build), tests and deployment guide. Existing installable PWA can still work, but dynamic authenticated pages are not intended for offline caching. This is not a full security audit or certified production build. Clear old NestMe service worker/site cache in staging if stale assets remain.

## API reference for future React Native integration
All private endpoints use the existing JWT cookie or `Authorization: Bearer <token>` via getAuthUser. No separate backend. JSON bodies are required for POST/PATCH. Current web clients use same-origin cookies.

- GET `/api/properties/map?north=...&south=...&east=...&west=...` (existing contract).
- GET `/api/properties/locations?q=...`, GET `/api/properties/recommended` (prior phases).
- GET/POST `/api/saved-searches`, GET/PATCH/DELETE `/api/saved-searches/:id`, GET/PATCH `/api/property-alerts`, POST `/api/property-alerts/check` (prior phases).
- GET `/api/properties/compare?id=ID1&id=ID2` — 1–4 public IDs, returns `{properties}` in requested order; unavailable listings omitted.
- GET `/api/shortlists` — current user collections.
- POST `/api/shortlists` — `{name, properties?: [id,...]}`.
- GET `/api/shortlists/:id` — `{shortlist,properties}`.
- PATCH `/api/shortlists/:id` — `{name?, properties?, share?: boolean}`; share=true generates a fresh token and returns sharePath once; share=false revokes. DELETE removes the owner's list.
- GET `/api/shortlists/shared/:token` — public read-only `{name,properties}`; no owner/contact data.
- GET `/api/site-visits` — `{userId,visits}`; buyer/host only, latest 100 ordered by visit time.
- POST `/api/site-visits` — `{propertyId, startsAt:"2027-01-01T10:30:00+05:30", phone, note?}`. Use a future date within 90 days. Returns `{visit}`.
- PATCH `/api/site-visits/:id` — `{action:"confirm"|"decline"|"cancel"|"complete"|"reschedule", startsAt?}`; reschedule requires a new future IST slot. Returns `{visit}`.
- GET `/api/properties/locality-insights?city=Hyderabad&state=Telangana&locality=Tellapur&listingType=sale&propertyType=apartment` — public current listing stats; no market valuation.
- GET `/api/cron/property-alerts` — server-only scheduler endpoint.

## Configure scheduler
Use your hosting scheduler (Vercel Cron if supported by your plan, or an external scheduler with HTTPS and authorization headers). Set CRON_SECRET to a random value of at least 24 characters, for example `openssl rand -hex 32`. Store it only in server environment and scheduler. Schedule GET `/api/cron/property-alerts` periodically (e.g. hourly if supported) with `Authorization: Bearer <CRON_SECRET>`. The endpoint checks property alerts and up to 100 due visit reminders per invocation. Reminder timing depends on scheduler frequency and workload; alert tracking is bounded. Do not expose the secret in NEXT_PUBLIC variables. Local test from your terminal with an exported CRON_SECRET:
```
curl -H "Authorization: Bearer $CRON_SECRET" http://localhost:3000/api/cron/property-alerts
```
For local alerts use the Saved Searches page's manual check. Scheduler is not automatically enabled by this package.

## Acceptance testing before live deployment
- Test all 4 existing property records with actual coordinates and corrected prices. Never guess location.
- Verify Explore map/list toggle, zoom, grouping, map search, drawing, location search and mobile widths (360/768/1440px).
- Compare 2–4 approved available listings. Mixed purposes are labeled. Test removing and clearing selections.
- Create two accounts. Create shortlist A, attempt access from B (must fail), share link in logged-out tab, revoke and verify old link 404. Verify unavailable properties not exposed.
- Request visit as buyer; host confirms, buyer reschedules, host reconfirms, cancellation and completion. Test wrong role, past date, slot conflicts, unrelated account access, property unavailable. Verify notification inbox and scheduler reminder. Verify legacy lead/appointment screens separately.
- Check city/locality stats and insufficient-data state. Verify existing sale/rent/lease filter and invalid-price exclusions.
- Test saved search alert opt-in/out, duplicate prevention, price drop, newly approved property, and scheduler authorization.
- Test sign-in, Google/phone login, upload, property add/edit (web and current mobile contract), existing payment flows in test mode, lead updates, support tickets, admin permissions, and logout. Do not use live payment credentials for testing.
- Confirm `npm run build`, no runtime errors, no public private-data caching, database indexes ready, backups available, mobile API compatibility. Use staging then release.

## Verification performed in preparation environment
40 unit tests passed; JavaScript/JSX static parsing and local-import resolution checks passed. Dependency installation in offline environment failed with npm ENOTCACHED (zod-validation-error); therefore full Next.js compilation/build, browser testing, MongoDB index creation/integration, Vercel deployment, and mobile client verification were NOT performed. Existing third-party integration configuration must be supplied by you. No production data was modified. This is the consolidated source release candidate, not a guarantee of production readiness.
