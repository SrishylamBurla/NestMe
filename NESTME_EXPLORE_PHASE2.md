# NestMe Web — Advanced Explore Search

Merge into the root of the existing NestMe web project **after** applying NestMe_Web_Merge_Update.zip. The patch contains 8 source/test files plus this guide (see manifest below). No new npm dependencies, environment variables or database migrations are required. Keep your existing environment and local changes.

## Features
- Pixel-distance marker grouping; click a group to zoom, and inspect nearby/coincident properties in a popup when no further zoom is useful.
- Compact property images, initial result-based zoom, and list-to-map zoom.
- Debounced database-backed city and address suggestions, recent selections in browser storage, and up to 8 selectable locations.
- Multi-location OR filtering, combined with all existing map filters; initial selection fits the combined stored property extents.
- The map endpoint remains compatible with clients that do not pass the new optional `localities` parameter.

## Merge manifest
- `src/components/search/ExploreMap.jsx` (replace)
- `src/components/search/ExploreLocationSearch.jsx` (new)
- `src/components/search/ExploreMarkers.jsx` (new)
- `src/lib/propertyMapQuery.js` (replace)
- `src/lib/exploreLocalities.js` (new)
- `src/lib/exploreClusters.js` (new)
- `src/app/api/properties/locations/route.js` (new)
- `tests/exploreAdvanced.test.mjs` (new)

## Verify
Run:
```
node --test tests/propertyMapQuery.test.mjs tests/propertyValidation.test.mjs tests/exploreAdvanced.test.mjs
npm run dev
```

Open `/api/properties/locations?q=Hyderabad`. Expect `{ "locations": [...] }` using available, approved, mapped properties only. Open `/explore`, type Tellapur, select a suggestion, add KPHB, and click Apply filters. The list should show matching properties inside the combined bounds; zoom and click grouped markers. Test Map and List modes, draw area, Reset and mobile widths. Use existing local port if different.

The suggestion service groups the actual stored city/state/address values, not a geocoder or a curated locality database. It cannot discover locations not represented by mapped listings, correct wrong coordinates, or normalize address variants. Recent selections are browser-local and may be stale; reselect from current suggestions when listings change. No Google Places API is used. Live MongoDB aggregation, full production build and browser interaction testing remain required.

## Validation
18 unit tests passed (6 new, 12 previous). Changed JS/JSX files and new tests parse successfully. No direct live database changes were performed.
