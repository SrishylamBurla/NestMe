# NestMe Web — Phase 3: Property details

Merge this archive into the existing Phase 1 + Phase 2 Next.js project root after backing up local changes. Do not replace your environment configuration. No new npm dependencies are required.

## Included
- Compact responsive details page, gallery with keyboard and touch navigation, fullscreen and zoom.
- Property overview, actual review distribution, review refetch, save/share and existing enquiry form.
- Sale-only EMI estimate, suppressed when stored price and parseable price label disagree.
- Optional floor-plan, video walkthrough and virtual-tour HTTPS links; Manage media is available to the listing owner, assigned agent or admin on the details page. No upload hosting or embedded player is included.
- Media updates use PUT /api/properties/:id/media, accept the existing auth cookie or bearer token and check authorization. Non-admin updates set the listing pending as in the existing edit flow. Admin updates preserve the existing approval status. The detail endpoint does not expose unapproved new media fields to unauthorized viewers. No existing records are migrated.
- Nearby categories and directions open Google Maps; no Places API, actual distance results or travel-time data are included.
- Visit request sends a dated IST enquiry via the existing leads/create endpoint. It is not a booking, availability calendar, confirmation workflow or reminder system.
- Similar listings exclude the current property; existing API routes and fields are retained, with optional media fields added.

## Merge files
Replace the existing page, Property model, amenities component and two properties API route files only after comparing local changes. All remaining source files are new. Phase 2 Explore files are not replaced.

## Test
Run from the existing project root:
```
node --test tests/propertyMapQuery.test.mjs tests/propertyValidation.test.mjs tests/exploreAdvanced.test.mjs tests/propertyDetails.test.mjs
npm run dev
```
Open /explore and click a listing (or /properties/<id>). Verify desktop and narrow mobile viewport, gallery, saved property, sharing, review, EMI, directions, request visit with a test account, and Manage media with an authorized listing owner. Verify unauthorized media requests are rejected, and confirm admin approval before republishing non-admin changes. Use trusted public HTTPS media URLs. Run npm run build before deployment.

## Verification
24 isolated unit tests passed across phases 1–3; 12 Phase 3 JavaScript/JSX/test files passed syntax parsing. No live database, full Next.js production build or browser end-to-end tests were performed here. Shared React Native API behavior should be integration-tested later.
