# PixelTrip

**Anywhere. Any budget. One plan.**

A standalone travel planning app for GitHub Pages and PixelOS. Production target: **https://trip.pixelarcade.com.au/**. This repository contains a working guest application and a separately deployable Cloudflare Worker. A repository commit does not configure DNS, GitHub Pages, OAuth registration or API credentials.

## Implemented features

- Responsive purple Pixel branding, destination photography, light/dark themes, reduced-motion support, keyboard command palette and lazy-loaded Leaflet maps.
- Guest trip editor; named trips, destination, dates, party size and a day-by-day itinerary. Add mapped or manually entered places, move activities using buttons or drag and drop, change periods/days, remove and lock visits.
- Route builder with ordered checkpoints, circular routes, walking/running/cycling/driving, distance thresholds, device location with permission, map markers and calculated path geometry.
- Natural-language intent extraction and itinerary refinement through the Worker when AI keys are configured. Suggestions select only actual OpenStreetMap location IDs returned by Overpass, with invalid IDs discarded and locked activities preserved. AI text is never used as geographic geometry, pricing or booking data.
- Google Maps directions, route-only shared links, GPX/KML/GeoJSON path exports, JSON backup/import, all-day ICS calendar, browser print/PDF.
- Expense ledger, per-person totals, budget progress and indicative Frankfurter currency conversion.
- Travel checklist, journal, local saved trips and manual offer shortlist. Prices entered by users remain explicitly unverified, retain entered fees/conditions and an added-at timestamp, and can be sorted within currencies.
- External provider searches for flights, lodging and transport, with category-specific fallbacks for parking, activities, cars and cruises. Supported parameters are encoded; Skyscanner is deliberately a generic search entry point rather than an undocumented prefilled URL.
- Curated destination discovery and map. No invented affordability scores, ratings, availability or booking confirmations.
- Optional PixelID authorization-code + PKCE connection using oidc-client-ts, session-scoped token storage, token revocation on app sign-out and explicit opt-in private cloud saves.
- PWA manifest, service worker and offline access to previously loaded app assets and locally saved trip text. Map tiles are **not** bulk downloaded or cached for offline use.

## Quick start

```sh
npm ci
cp .env.example .env.local
npm run dev
```

`npm test` runs core/security/Worker contract checks. `npm run build` checks TypeScript and builds to `dist/`. `npx playwright install chromium && npx playwright test` runs desktop/mobile browser checks. On a machine with Chromium installed, use `CHROMIUM_PATH=/usr/bin/chromium npx playwright test`.

## Deployment

### 1. Static frontend

1. In this repository's **Settings → Pages**, choose **GitHub Actions** as the source. The included workflow builds, runs tests and deploys `dist/` on pushes to main. A Pages deployment requires this repository setting and may fail until it is enabled.
2. Add the custom domain **trip.pixelarcade.com.au** in Pages settings, configure the DNS record with your DNS provider and enable HTTPS after certificate issuance. Use the exact DNS destination GitHub shows for your account. There is no CNAME file in this initial commit so a deployment cannot claim the domain before DNS/Pages setup.
3. In **Settings → Secrets and variables → Actions → Variables**, add the public frontend settings below. Re-run the workflow after changing them. None are private API keys.

| Frontend variable | Value |
| --- | --- |
| `VITE_API_URL` | Your deployed Worker HTTPS URL, without a trailing slash |
| `VITE_PIXELID_ISSUER` | PixelID Supabase issuer, e.g. `https://PROJECT.supabase.co/auth/v1` |
| `VITE_PIXELID_CLIENT_ID` | Registered public OAuth client ID for PixelTrip |
| `VITE_PIXELID_REDIRECT_URI` | `https://trip.pixelarcade.com.au/`, or the exact registered GitHub Pages URL while staging |

The relative Vite base and hash-based route sharing work on `https://hellven73.github.io/pixeltrip/` as well as the custom domain. Register the exact staging callback separately when using it. Never use localhost as a production callback. The frontend validates callback host and HTTPS.

### 2. Worker APIs

Use your own Cloudflare account on a free plan; no billing upgrades are required by this code.

```sh
npx wrangler deploy --config worker/wrangler.toml
npx wrangler secret put GEMINI_API_KEY --config worker/wrangler.toml
npx wrangler secret put HEIGIT_API_KEY --config worker/wrangler.toml
```

Optionally add `GROQ_API_KEY`. Set secrets with Wrangler prompts; never commit them or prefix them with `VITE_`. The Worker uses the current HeiGIT routes, `/openrouteservice/v2/directions/.../geojson` and `/pelias/v1/search`, rather than the retired openrouteservice.org host.

Rate limiter bindings in wrangler.toml are required: 20 data requests/minute and 2 AI operations/minute per client IP, per Cloudflare location. Universal search uses one intent operation and one generation operation. These are approximate, local abuse controls; they do not enforce a global provider budget. Keep providers on free tiers and set provider quotas/spend limits. New namespaces must not collide with other Workers in your account. Worker request sizes, route checkpoint counts, AI plan length and cloud record sizes are bounded. Health flags indicate configuration, not a successful live round trip.

Endpoints:

| Endpoint | Purpose | Required secret/service |
| --- | --- | --- |
| `GET /health` | Configuration capabilities | None |
| `POST /places` | Explicit geocoding; no autocomplete requests | HeiGIT key for addresses; Open-Meteo city-only fallback |
| `POST /intent` | Structured intent, destination and constraint extraction | Gemini or Groq |
| `POST /plan` | AI choice from actual nearby OSM POIs + forecast | Gemini or Groq, Overpass, geocoder |
| `POST /route` | Real path geometry and provider duration/distance | `HEIGIT_API_KEY` |
| `POST /weather` | Current, hourly and 7-day daily weather | Open-Meteo, no key for noncommercial use |
| `POST /currency` | ECB-based indicative conversion | Frankfurter, supported currencies only |
| `GET/POST/DELETE /trips` | Private per-user cloud trip storage | D1 + configured PixelID |

AI defaults are `gemini-2.5-flash`, then `gemini-2.5-flash-lite`, then optional Groq `openai/gpt-oss-20b`. Model IDs can be overridden server-side. Availability and free quotas depend on your provider account and region; provider errors fail safely. No paid model is enabled automatically. The gateway has bounded provider fallback, timeouts, output validation, data caching and request deduplication. Streaming, a general-purpose tool-calling agent and automatic backoff/retries are not implemented in this release. Public geographic/weather results are edge-cached, while AI prompts, authorization and private cloud results are never cached.

### 3. PixelID and cloud storage

Inspected upstream `hellven73/pixelid/docs/INTEGRATION.md`, `sdk/index.ts`, `src/client.ts`, plus PixelOS's registry and ecosystem integration. PixelID requires an operator-approved public OAuth client; the portal does not provision clients automatically. Use authorization code + PKCE, token endpoint authentication method `none`, exact HTTPS callbacks and `openid profile email` scopes. Enable the upstream PixelID OAuth server and consent UI first. A live OAuth round trip has **not** been tested without that registration.

The frontend uses oidc-client-ts with the upstream contract. It does not treat an ID token as an API access token, copy account portal storage, or request PixelID private account tables. Guest data is not uploaded until the user clicks upload.

For cloud saves:

```sh
npx wrangler d1 create pixeltrip
```

Add the returned binding to `worker/wrangler.toml`:

```toml
[[d1_databases]]
binding = "DB"
database_name = "pixeltrip"
database_id = "YOUR_RETURNED_DATABASE_ID"
```

```sh
npx wrangler d1 execute pixeltrip --remote --file worker/schema.sql --config worker/wrangler.toml
npx wrangler secret put PIXELID_ISSUER --config worker/wrangler.toml
npx wrangler secret put PIXELID_CLIENT_ID --config worker/wrangler.toml
npx wrangler secret put PIXELID_PUBLISHABLE_KEY --config worker/wrangler.toml
npx wrangler deploy --config worker/wrangler.toml
```

`PIXELID_AUDIENCE` defaults to `authenticated`. Use your issuer's actual API access-token audience. Worker validation requires ES256/RS256 signature via issuer JWKS, exact issuer/audience, expected `client_id`, `role=authenticated`, expiry, and a live Supabase `/user` check. Confirm these claims against your registered client's staging access token before enabling cloud UI. Cloud D1 records are scoped by verified issuer + subject in every SQL query; access uses prepared statements. Cloud records are limited to 50 per account, 500 KB per trip. `DELETE /trips?id=TRIP_ID` deletes only the authenticated owner's record. Local deletion does not delete an uploaded cloud copy.

`ALLOWED_ORIGINS` must contain exact frontend origins (no paths). Do not add wildcards. Add `http://localhost:5173` explicitly for local Worker testing only. CORS is not authentication; public AI endpoints require free-tier quotas and abuse monitoring before wider launch.

### 4. PixelOS launch

`public/pixelos-app.json` provides launch URL, icon, capabilities and authentication metadata. Open the standalone HTTPS app through PixelOS's browser or an external window. OAuth should run externally when browser embedding prevents redirects or storage access. The PixelOS registry integration is prepared as draft PR https://github.com/hellven73/pixelos/pull/1. It adds PixelTrip to PixelStore and uses the existing ecosystem launcher. The three changed modules passed strict TypeScript compilation; the full PixelOS suite has not been run. Keep the PR draft until PixelTrip's production domain is live; PixelOS has not been redeployed.

## Provider access audit

Checked against official documentation on 12 December 2026. Provider conditions can change; re-check before enabling a live adapter.

| Provider | Current decision and restriction | Official source |
| --- | --- | --- |
| Skyscanner | Commercial partner approval required. External search only; no scraping or copied results. | https://www.partners.skyscanner.net/contact/travel-api |
| Google Flights | Partner-facing integration specifications are not an unrestricted consumer search API. Use external search. | https://developers.google.com/travel/flights |
| Booking.com | Managed Affiliate Partner, contract, credentials and production readiness required. Search link only. | https://developers.booking.com/demand/docs/getting-started/prerequisites |
| Agoda | Partner site credentials required. No data adapter enabled. | https://developer.pps.agoda.com/docs/getting-started |
| Expedia | Rapid partner onboarding required. External lodging search only. | https://developers.expediagroup.com/rapid/setup |
| Trip.com | Affiliate tools available after signup; open inventory API access not verified. No API adapter enabled. | https://www.trip.com/partners/index |
| Amadeus | Official developer organisation marks Self-Service deprecated. Older free-tier tutorials must not be treated as current access. No adapter enabled. | https://github.com/amadeus4dev |
| Duffel | Separate test/live credentials; live onboarding and commercial terms must be reviewed. No production pricing adapter enabled. | https://duffel.com/docs/guides/getting-started-with-the-dashboard |
| Rome2Rio | No current unrestricted production API access verified. External route link only. | https://www.rome2rio.com/ |
| TfNSW | Official trip planner / GTFS APIs available with access token and applicable conditions. No token supplied; transit links only. | https://opendata.transport.nsw.gov.au/developers/documentation |
| HeiGIT | API key, per-profile restrictions and quotas. Current host verified in official API playground. | https://playground.heigit.org/ |
| OpenStreetMap / Overpass | OSM attribution, community-hosted service capacity, no uptime guarantee. Only explicit planning requests; results cached. | https://wiki.openstreetmap.org/wiki/Overpass_API |
| Nominatim | Public server restricts load and forbids client autocomplete. Not used by this app. | https://operations.osmfoundation.org/policies/nominatim/ |
| OSM tiles | Attribution and standard public tile policy. No prefetch or offline tile downloading. | https://operations.osmfoundation.org/policies/tiles/ |
| Open-Meteo | Free hosted endpoint is noncommercial and quota-limited. Commercial monetisation needs a permitted alternative or approved commercial plan. | https://open-meteo.com/en/pricing |
| Gemini | Selected 2.5 Flash models list a free tier; account quotas apply and free-tier content may improve Google products. | https://ai.google.dev/gemini-api/docs/pricing |
| Groq | Account-specific request/token limits; no unlimited allowance. | https://console.groq.com/docs/rate-limits |
| Frankfurter | Reference exchange rates, not a real-time FX trading or payment quote. | https://frankfurter.dev/ |

## Remaining limitations

This release implements the guest planning foundation and credential-gated backend; it is not the complete three-phase product described in the brief.

- Live price feeds, verified cheapest/fastest/best-value sorting, fare calendars, nearby-airport/multi-city pricing, live hotel availability, price history and alerts are not implemented. External providers handle their filters. No price estimates or fake inventory are shown.
- AI itineraries use POIs within 7 km of one geocoded destination, not a global multi-city optimiser. They have no verified opening-hour or transport schedule solver. Periods are suggestions, not timed bookings; OSM hours are explicitly unverified. Destination ambiguity needs user review.
- Routes follow the user's checkpoint order. Distance overages are flagged; automated scenic detours, alternative route ranking, accessibility guarantees, elevation profiles and public/mixed-transport schedules are not implemented. Routing depends on mapped network quality.
- Full itinerary generation supports 1–14 days; the manual editor supports up to 30. Lock retention fails clearly if a locked place is no longer available in the mapped candidate set.
- Forecasts show the next 7 days, not historical or far-future travel dates. Weather failures do not block an otherwise valid itinerary. No guaranteed seasonal event or holiday database is connected.
- Explore is a curated gallery/map, not budget-ranked live discovery. Budget amounts are entered by users; there are no fabricated savings projections. Expense splitting is equal per-person only.
- No collaborative editing, notifications, QR generation, personalised ranking, airport transfers, reservations, external email import or payment flow. No background jobs or paid services are activated.
- Local guest saves are per browser, not automatically cross-device. Clear browser storage removes them; export JSON for backups. Cloud sync is explicit, not automatic conflict resolution. Live OAuth and deployed cloud/AI/routing round trips require your credentials and registration.
- Service worker keeps previously loaded application assets and saved text available offline. Photos, routing, provider searches, live map tiles, forecasts and AI require a connection.
- Leaflet map layers are capped by the planner's checkpoint limit; clustering is not needed at this scale. Fullscreen map mode is not implemented.

## Validation

See `TEST-RESULTS.md` for the checks actually run and the limits of mocked provider tests. Credentials and deployment were not available during the initial implementation, so a configured flag must never be described as a verified working live integration.

## Current deployment status

The first GitHub Actions run passed dependency installation, all 14 core checks, TypeScript/Vite build, all 8 desktop/mobile browser checks and artifact upload. Pages deployment returned HTTP 404 with GitHub’s explicit instruction to enable Pages. In Settings → Pages, choose GitHub Actions, then re-run the failed deploy job or push a new commit. The browser session available during setup was signed out, so repository Pages settings could not be changed. No live site or custom-domain deployment is claimed.
