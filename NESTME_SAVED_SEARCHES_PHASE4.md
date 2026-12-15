# NestMe Web Phase 4 — Saved searches and property alerts

Merge this package into the project **after Phase 1, 2 and 3**. No additional npm packages are needed. Back up any local edits before replacing files. Keep `.env`, signing keys and other credentials out of source control.

## Local setup
1. Run `node --test tests/*.test.mjs` from the project root.
2. Run `node scripts/create-property-alert-indexes.mjs` using your existing `MONGO_URI` (the script explicitly selects the same `irealestate` database as `src/lib/db.js`). This creates only the declared indexes and does not delete data. Required before using alerts, especially if autoIndex is disabled: the unique user/alertKey index prevents duplicate notification inserts; the user/slot index limits saved searches under concurrent requests. Use a development database first.
3. Run `npm run dev`. Sign in, open `/explore`, apply filters and choose Save search. Enable notifications explicitly if desired.
4. Open `/saved-searches` or navigate there through `/saved`. Rename/delete saved searches, turn alerts on/off, open results, and enable favourite price alerts.
5. Use **Check for alerts now**. Initial snapshots of current matching listings are established on save/enable. Existing listings do not create initial notifications.
6. For a real integration test, use a test listing: after baseline, approve a new matching listing, or lower an existing matching listing's price and keep its price label consistent. Wait at least one minute between successful manual checks. Open the existing NestMe notification bell. Repeat a check and confirm no duplicate alerts. Confirm a second user cannot see/edit the first user's search. Test in two browser sessions and verify browser/production build.

## Background scheduling (not enabled by this ZIP)
- The protected endpoint `GET /api/cron/property-alerts` processes **one due alert profile per invocation**, with a database lease; successful profiles are due again in one hour, failures in five minutes. The scheduler must invoke it repeatedly, not only once per hour for the entire app. Throughput depends on number of profiles, cadence and query duration. Monitor failures/backlog and scale workers before large rollout.
- Configure a long random `CRON_SECRET` (minimum 24 characters) in your deployed server environment. An external scheduler must send `Authorization: Bearer <CRON_SECRET>` to `https://nestme.in/api/cron/property-alerts`. Never embed the secret in browser/mobile code or a URL. For Vercel Cron, configure the path and schedule in your existing `vercel.json` according to your plan's supported cadence; Vercel can supply this header from the CRON_SECRET environment variable. No automatic schedule is installed here to avoid unexpected production costs or plan incompatibility.
- Example local request (after exporting the secret): `curl -H "Authorization: Bearer $CRON_SECRET" http://localhost:3000/api/cron/property-alerts`.
- The web header refreshes its notification query once per minute and when the bell is opened. This phase creates **in-app notifications**, not push/email/SMS. The app can use the same existing notification API when integrated. The notification type is `system` to remain compatible with the existing enum and client.
- Up to 10 saved searches and 250 matching listings per search or 250 favourites are monitored. Broad searches still work as saved criteria but alert tracking pauses instead of silently tracking a partial set. A new baseline is established if the scope is narrowed or a paused scope later fits the limit.
- Search match alerts mean newly observed matching approved/available mapped properties (including newly approved listings), once per user/property while that notification remains stored. Price drops are detected between observations for still-matching properties and saved favourites, once per destination price while the notification remains stored; sale/rent/lease changes are not comparable. Only valid consistent numeric prices qualify. New favourites are first observed at the next check; changes between checks can be missed. Re-enabling an alert establishes a fresh baseline. These are snapshots, not full historical price tracking.
- Recommendations are rule-based current matches of the user's saved criteria, up to 24 distinct properties. No AI or external data provider.

## Shared REST API (cookie JWT or Bearer JWT)
All routes below except the scheduler are user scoped and use existing auth. All JSON writes use Content-Type: application/json.
- GET /api/saved-searches -> {searches}
- POST /api/saved-searches -> {search}; body {name, criteria, alertsEnabled}; criteria is a flat object of the existing map API parameters, including north/south/east/west. localities and polygon use JSON strings, just like the map API. Example: {"name":"Hyderabad homes","criteria":{"north":17.7,"south":17.1,"east":78.8,"west":78.1,"listingType":"sale","beds":"3","maxPrice":"10000000"},"alertsEnabled":true}
- GET /api/saved-searches/:id -> {search}
- PATCH /api/saved-searches/:id -> {search}; supports name, criteria, alertsEnabled
- DELETE /api/saved-searches/:id -> {success:true}
- GET /api/property-alerts -> {favoriteAlerts,favoriteStatus,lastCheckedAt}
- PATCH /api/property-alerts -> same; body {favoriteAlerts:true}
- POST /api/property-alerts/check -> {checked,message?}; manual check limited to one successful check/minute and serialized per user
- GET /api/properties/recommended -> {properties}; each result includes matchedSearch
- GET /api/notifications -> existing array response, now accepts Bearer auth and safely rejects anonymous requests

## Verification scope
Unit tests cover criteria validation, baseline behavior, change detection, stable keys and price consistency. They do not execute MongoDB queries or HTTP handlers. Test database indexes, real notifications, user isolation, scheduler, Next build, and browser behavior on your development deployment before production.
