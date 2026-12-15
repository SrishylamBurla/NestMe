# NestMe — Homepage redesign

Base: NestMe_Web_Final.zip (the consolidated web source release from the previous step).

## Quick merge (recommended for an existing local project)
Copy the two files below into the same relative paths in your existing NestMe root:
- `src/app/page.js` — replaces the homepage.
- `src/app/home.module.css` — new scoped styles.

No backend, database, shared components, or npm dependency changes. Keep your existing `.env` and all local work. The full updated ZIP is an alternative if you have not made local changes since the consolidated release.

Run `npm run dev` from the project root and open `http://localhost:3000`.
For a clean installation, copy your existing environment configuration, run `npm ci`, and then `npm run dev`.
Run `npm test` and `npm run build` before deployment.

## Design and behaviour
- Responsive ivory/teal homepage, editorial architectural hero using the existing local `/search/e1.jpg` photo.
- Editable Buy/Rent/Lease search with property type, forwarding supported filters to `/properties`.
- Real listing cards with listing purpose, price, location, specifications and comparison actions.
- Latest/price sorting and purpose tabs replace the old separate trending and premium carousels. The existing list endpoint does not implement a view-count sort or minimum price filter, so this page does not claim those features.
- The first page of catalogue results is filtered for approved, available listings; further results are available through the catalogue. No changes to shared list API.
- City suggestions and mapped listing counts from `/api/properties/locations`, not invented market statistics.
- Links to Explore, comparison, locality insights, saved searches, shortlists, visits, property posting and role-aware agent options.
- Buyer journey, FAQs and a footer theme scoped to the homepage.
- Entrance, subtle hero photo zoom, brief floating card, hover effects, loading skeletons and progressive scroll reveal on browsers supporting scroll timelines. Reduced-motion preference disables these effects.
- Removed the blocking three-second splash screen from the home route; the PremiumSplash component remains untouched.
- Existing header, footer, auth, notification, newsletter and mobile bottom navigation components are reused.

## Validation
- JSX source parsed successfully with TypeScript's JSX parser.
- CSS parsed successfully using PostCSS.
- All direct local imports and static route directories verified against the base project.
- All 40 existing unit tests passed. These are not browser/UI tests.
- The full Next.js production build and live browser/database integration have not been verified in this environment.
- The full ZIP is based on the last consolidated release; local changes made since then are not included.
