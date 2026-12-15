# NestMe web + shared backend update

This update is based on the supplied nestme.zip snapshot, not the current local working tree. Use the merge package if you have newer local changes; review diffs before overwriting. No database records are automatically modified.

## Setup (Windows PowerShell)
1. Back up your local project and commit/stash local edits.
2. For the merge ZIP, copy its contents into the existing project root (the folder with package.json). For the complete ZIP, extract into a separate folder and copy your own local .env files and any required Firebase service account configuration securely. Never commit them. Existing Firebase Admin initialization requires environment credentials or serviceAccountKey.json.
3. From that folder run `npm ci` if dependencies are not already installed. Existing Leaflet and React Leaflet dependencies are reused; no new package or Google Maps key is needed for this web map.
4. Run `node --test tests/propertyMapQuery.test.mjs tests/propertyValidation.test.mjs`.
5. Run `npm run dev` and visit `/explore` or the Home page's Explore on map button.
6. Sign in as admin and visit `/admin/property-quality`, or click Review property data quality on the admin properties screen. Correct the locations and prices after checking the real listing details. Owner/agent edits continue to require approval; admin edits preserve approval.
7. Test new property and edit forms for each role, then test the existing mobile property API contract with the current mobile app before deployment.
8. Run `npm run build` with your real environment configuration. Deploy to the existing Vercel project only after testing.

## Map API
GET /api/properties/map?north=17.7&south=17.1&east=78.8&west=78.1&listingType=rent
Optional: q, city, propertyType, beds, furnishing, minPrice, maxPrice, sort, limit, polygon (JSON array of [lat,lng] pairs; 3–60 points, local non-dateline polygon).
Returns properties, total, returned, truncated, bounds. Coordinates remain location.lat and location.lng; one image per result.
Only approved, available properties with valid numeric coordinates are returned.

## Existing listings to review (from the API response supplied by the user)
- 3bhk house: missing latitude; verify the longitude too. Label 1.00cr conflicts with numeric 1000000. Confirm actual amount before correction.
- Vijay Arcade: both coordinates missing; pin exact site.
- Plot in Jubilee hills: within Hyderabad bounds but listed as rent. Verify title/address/type consistency.
- 3 BHK in Akshara Apartments: saved coordinates are outside the Hyderabad search bounds. Verify actual property pin.
The audit detects missing/range-invalid locations and recognized price label discrepancies; it cannot detect all geographically plausible but incorrect locations.

## Compatibility and limits
POST /api/properties and PUT /api/properties/:id retain multipart fields lat/lng, priceLabel/priceValue, amenities[] and images. Both now reject missing/invalid coordinates or recognized mismatched price labels with HTTP 400. Existing mobile clients sending incomplete data must handle this validation. Cookie authentication remains supported; these routes additionally accept the existing JWT via Authorization Bearer.
The public map uses Leaflet with OpenStreetMap standard tiles (respect provider usage policy; configure a production tile provider if traffic warrants). No Google Places autocomplete, marker clustering, saved searches, site-visit scheduling or other future roadmap modules included in this update. Polygon filters use an even-odd local boundary expression; live MongoDB verification required. No database migration or automatic geocoding.
Validation: 12 Node unit tests pass; modified JS/JSX syntax parsed with Babel. Full Next build, browser interactions, production authentication and live DB tests were not run here. Existing project dependencies and unrelated code are preserved, not audited end-to-end.
