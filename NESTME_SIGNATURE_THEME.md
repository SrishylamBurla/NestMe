# NestMe Signature Theme — final web release

This is a colour-system update to `NestMe_Web_Final_Homepage.zip`, including all prior web phases. It does not modify the React Native project.

## Brand palette
- Midnight navy `#14283E`: brand headers, headings and dark panels.
- Ocean teal `#067476`: primary action and map accents.
- Champagne `#E9B76A`: restrained brand accents and focus on dark surfaces.
- Porcelain `#F6F8FB`: application background.
- White `#FFFFFF`: cards and content surfaces.
- Steel `#53677D`: secondary text.

Global Tailwind v4 theme tokens restyle all 53 page routes through the shared root layout. Legacy decorative indigo/purple/pink/cyan classes are replaced by coordinated teal classes in UI files; warning, success and error colours remain separate. The homepage has a dark architectural hero with a light search panel, gold headline accent and existing CSS motion. Shared headers, footer, authentication, bottom navigation, admin sidebar, map and discovery headers have targeted updates. Existing photography, social logos and map tiles are not recoloured.

## Installation
Choose ONE package:
- Full release: extract into a new folder, restore your existing `.env` / `.env.local`, run `npm ci` and `npm run dev`.
- Theme-only patch: back up your existing project, extract into the root of your latest NestMe web project and review/overwrite the matching source files. This patch is based on the previously delivered final homepage release; reconcile any local edits. No additional dependencies needed.

Run `npm test` and `npm run build` before deploying. The theme-only patch does not change APIs, database models, scripts, environment configuration, dependencies or payment functionality.

## Verification
- 40/40 existing automated unit tests passed.
- TypeScript parser checked 316 JS/JSX/MJS/TS source/test/script files with no syntax diagnostics.
- PostCSS parsed both CSS files.
- Principal palette contrast (white on teal 5.57:1, gold on navy 8.16:1, muted steel on white 5.83:1).
- Full production build and browser layout/contrast testing remain required. Static checks do not prove every screen or state renders correctly.
- All 53 routes inherit the root theme; 29 page source files are directly changed, while other routes are styled through shared components and CSS.

## Browser acceptance checklist
Check home, login/register/reset, search/explore, property details, compare, shortlists, visits, alerts, insights, add/edit property, favourites, profile, leads/enquiries, agent and admin dashboards, support, subscription/checkout and legal pages on mobile, tablet and desktop. Check focus, disabled states, semantic status colours, overlays, map controls, dialogs, payment flow and reduced-motion preferences.

## Route inventory
- `/about`
- `/add-property`
- `/admin/agents`
- `/admin/dashboard`
- `/admin/leads`
- `/admin/pending-properties`
- `/admin/properties/[id]`
- `/admin/properties/edit/[id]`
- `/admin/properties`
- `/admin/property-quality`
- `/admin/subscriptions`
- `/admin/support`
- `/admin/users`
- `/agent/properties/edit/[id]`
- `/agents/[agentId]/dashboard`
- `/agents/[agentId]/enquiries`
- `/agents/[agentId]/leads`
- `/agents/[agentId]`
- `/agents/[agentId]/properties/[propertyId]`
- `/agents/[agentId]/properties/edit/[id]`
- `/agents/[agentId]/properties`
- `/agents/[agentId]/stats`
- `/auth`
- `/checkout`
- `/compare`
- `/delete-account`
- `/explore`
- `/forgot-password`
- `/locality-insights`
- `/login`
- `/logout`
- `/me/edit`
- `/me`
- `/my-enquiries`
- `/my-leads`
- `/my-properties/edit/[id]`
- `/my-properties`
- `/payment-success`
- `/privacy-policy`
- `/properties/[id]`
- `/properties`
- `/register`
- `/reset-password/[token]`
- `/saved`
- `/saved-searches`
- `/search`
- `/shortlists`
- `/shortlists/shared/[token]`
- `/site-visits`
- `/subscribe`
- `/support`
- `/users/[userId]`
- ``
