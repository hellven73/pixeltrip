# PixelTrip

**Anywhere. Any budget. One plan.**

Live site: https://hellven73.github.io/pixeltrip/

PixelTrip runs on GitHub Pages. The core personal travel planner works without private API keys; an optional server-side AI gateway provides model-based generation when deployed.

## Working features

- Responsive light/dark interface, command palette, destination photography, PWA, offline local trip text and lazy-loaded Leaflet maps.
- Explicit location/address search through Photon/OpenStreetMap with cached results. No background autocomplete or bulk place scraping.
- Walking/running, cycling and driving routes use the matching FOSSGIS/OSRM network. The route displayed and exported is actual provider geometry. Checkpoints can be reordered, removed, entered manually or chosen from search. Circular routes and distance-limit warnings work. Running uses the pedestrian profile; duration is a walking-profile estimate.
- Universal search recognises a bounded set of destination names and basic categories/date/party constraints without AI. Unknown destinations can be entered explicitly in the planner. A day-trip request creates mapped stops and calculates a walking path.
- Automatic non-AI itineraries select real nearby OpenStreetMap POIs and arrange suggestions by proximity. Mapped opening hours remain unverified. When the community POI service is unavailable, Sydney can use the explicitly labelled curated harbour checkpoints. Other unavailable destinations fail clearly rather than inventing places. This mode is labelled map-based; it is not a conversational AI model.
- Real current/hourly/7-day weather from Open-Meteo; indicative reference currency conversion from Frankfurter.
- Editable daily visits, activity locks, expense ledger, equal per-person totals, budget progress, checklist and journal.
- Local saved trips, JSON backups/import, route-only share links, actual GPX/KML/GeoJSON, all-day ICS and browser print/PDF.
- External travel provider searches and manually imported offer comparisons. User-entered amounts are unverified. Flight/hotel availability, fare calendars and live cheapest-price rankings are not claimed.
- Existing PixelID email/password sign-in through the same approved shared Supabase project used by PixelID. Social-only accounts are directed to the PixelID portal. Optional OIDC/PKCE support remains available with a registered OAuth client.
- Explicit cloud upload/load uses a separate `pixeltrip_trips` table with owner-based RLS. Guest data is uploaded only when the user clicks upload. Local deletion does not delete a cloud copy.

## Quick start

```sh
npm ci
npm run dev
npm test
npm run build
npx playwright install chromium
npx playwright test
```

No private API key is required for the core planner. Set frontend build variables only if overriding the deployed shared account project or adding the private AI backend. Never put private keys in `VITE_` variables.

## Public data services and privacy

| Service | Purpose | Operating conditions |
| --- | --- | --- |
| Photon | Explicit address/place search | Occasional personal queries; cached; no autocomplete polling |
| Overpass | Nearby mapped attractions, parks and food places | Bounded query, timeout and cache; may be unavailable |
| FOSSGIS OSRM | Foot, bike and car paths | Noncommercial reasonable use, at most one request/second per browser, attribution and map correction link |
| Open-Meteo | Forecasts | Hosted free endpoint is noncommercial and quota-limited |
| Frankfurter | Reference currencies | Indicative rates; payment fees and spreads excluded |

These public services receive the locations explicitly searched or routed and have no uptime guarantee. Location permission is requested only by the current-location control. Map tiles are not bulk downloaded. A larger or commercial launch requires appropriately provisioned providers rather than treating community endpoints as unlimited infrastructure.

## Accounts and cloud trips

`src/shared-account.ts` contains the **public**, existing PixelID Supabase URL and publishable key. It has no service-role key. Passwords go directly to Supabase Auth through the official pinned SDK; PixelTrip does not save the password. The SDK stores its session in the origin-scoped `pixeltrip-pixelid` storage namespace and refreshes tokens. Sign-out affects this app's local session.

The shared project is `lgnlijjtpwkqoavkddhb`. Its existing account tables are not queried or changed by PixelTrip. The new `public.pixeltrip_trips` table is separate. SQL for the applied schema is in `supabase/pixeltrip-trips.sql`.

Authenticated users may select, insert, update and delete only rows whose owner equals `auth.uid()`. Anonymous access is not granted. Data are JSON-size-limited, and upserts use the composite owner/trip key. A transaction-based database probe confirmed an owner can read their test trip and another subject cannot; the probe was rolled back. UI sign-in/upload is covered by browser tests with mocked Auth/REST responses. A live login/upload round trip with the owner's credentials still needs user validation.

| Optional public build variable | Purpose |
| --- | --- |
| `VITE_PIXELID_SUPABASE_URL` | Override shared PixelID Supabase project URL |
| `VITE_PIXELID_SUPABASE_KEY` | Matching publishable key only |
| `VITE_PIXELID_ISSUER` | Optional registered PixelID OIDC issuer |
| `VITE_PIXELID_CLIENT_ID` | Optional public OAuth client ID |
| `VITE_PIXELID_REDIRECT_URI` | Exact callback `https://hellven73.github.io/pixeltrip/` |

## Optional AI backend

The standalone `worker/gateway.mjs` is the recommended Groq-only AI gateway. Its Cloudflare service is `pixeltrip-api` at https://pixeltrip-api.wgrblx.workers.dev. Its native REQUEST_LIMITER (20/min) and AI_LIMITER (2/min) bindings are configured. Private keys are runtime secrets only; no paid plan is enabled. The older `worker/index.mjs` remains an optional extended adapter with Gemini/HeiGIT/D1 support.

```sh
npx wrangler deploy --config worker/wrangler.toml
npx wrangler secret put GROQ_API_KEY --config worker/wrangler.toml
```

The public endpoint is configured in `public/config.json`; `VITE_API_URL` can override it at build time. Public places/routes/weather/currency and shared PixelID storage continue to work independently of the gateway. If AI is missing, fails or is over quota, the client falls back to explicitly labelled map-based planning. A configured key is not considered a verified model connection until a live generation request succeeds.

Server-only variables:

- `GROQ_API_KEY` and/or `GEMINI_API_KEY` for AI.
- Optional `HEIGIT_API_KEY` for credentialed geocoding/routing.
- Optional `PIXELID_ISSUER`, `PIXELID_CLIENT_ID`, `PIXELID_PUBLISHABLE_KEY`, `PIXELID_AUDIENCE` plus the `DB` D1 binding for the Worker's OAuth-owned trip API. Direct shared-project cloud storage is used when no Worker URL is configured.

The Worker validates AI-selected IDs against actual mapped POIs, has bounded provider fallback, timeouts, CORS and request rate-limit bindings. Models default to Gemini 2.5 Flash, Flash-Lite and Groq `openai/gpt-oss-20b`; account-specific free quotas apply. Credentials must be entered only into server-side secret storage, never GitHub source or frontend bundles.

The dedicated Groq key created during setup was not connected because its one-time value was not retained by the browser clipboard. It must be revoked/replaced through an approved secure transfer before AI activation. No working AI connection is claimed from key creation alone.

## Deployment

GitHub Pages is enabled with **GitHub Actions** and the custom-domain field is empty. The workflow tests, builds and deploys `dist/` after pushes to main. Relative asset paths support `/pixeltrip/`.

The PixelOS launcher was merged through https://github.com/hellven73/pixelos/pull/1 and its test/build/deployment workflow passed. PixelTrip is available to install through PixelStore.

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


## Remaining limits

- Prices and bookings remain on provider websites; no live pricing feed or booking confirmation is fabricated. Supplier partner access is a separate dependency.
- Map-based drafts do not guarantee opening hours, accessibility, seasonal events, optimal schedules or minimum total distance. Review all stops and path distance. Nearby data are bounded to one destination.
- Full AI conversation, streaming, multi-city optimisation, collaborative editing, price alerts and notification jobs remain unavailable until implemented and provisioned. These are not represented as completed features.
- Public providers can fail or throttle. Offline mode preserves previously loaded app assets and saved trip text/geometry, not live map tiles, provider searches or weather.
- Shared PixelID email/password and private storage are configured and schema-tested; live owner sign-in requires their credentials. Social sign-in is not implemented in the direct shared-project form.

## Validation

See `TEST-RESULTS.md` for actual test counts, live provider probes and the boundary between mocked tests and live integrations.

### Aviasales cached flight fares

The Flights tab includes a month fare finder backed by `POST /flights` in `worker/gateway.mjs`. Activate it by joining Aviasales in Travelpayouts and adding the API token as the Cloudflare production **Secret** `TRAVELPAYOUTS_TOKEN`. Never add it to Vite variables, GitHub source, screenshots or chat. Account signup/program terms must be accepted by the account owner. No paid plan is enabled by this code.

Official docs: https://travelpayouts.github.io/slate/ and https://support.travelpayouts.com/hc/en-us/articles/203956083-Requirements-for-Aviasales-data-API-access

This is the Data API, not the restricted live Flight Search API. It uses `/v2/prices/latest`, economy, one adult, explicit month/currency and journey type. Results are cached for 15 minutes; only provider-marked actual fares found in the past 48 hours with matching route/month are shown. These are indicative cached fares and may disappear or change. A return result displays its actual return date, which may differ from the itinerary. No flight booking or universal cheapest-price claim is made. Empty results do not imply sold-out flights. Search uses the existing native REQUEST_LIMITER, independently of AI allowance.

Activation status: adapter implemented/tested; provider account/token and a live fare response still required.

### Current flight quotes and seller booking links

`POST /live-flights` uses SerpApi's Google Flights API with `no_cache=true`. Requires a production Cloudflare **Secret** `SERPAPI_KEY`. No key is requested from site visitors. Exact-date adult economy searches support outbound selection, return selection and seller booking options. Seller buttons preserve Google's returned redirect URL and POST fields to reach the booking site; they do not create a booking or collect payment. Separate-ticket prices are explicitly labelled. Search and booking-option calls consume provider quota; free SerpApi currently lists 250 searches/month. No paid plan or automatic billing is enabled by this code. Missing configuration/quota/provider failure produces an honest error and leaves cached discovery available.

Provider docs: https://serpapi.com/google-flights-api and https://serpapi.com/google-flights-booking-options . Free plan: https://serpapi.com/pricing . Activation and live verification still require the account owner to sign up/sign in and connect their key. Current quotes can change at checkout.
