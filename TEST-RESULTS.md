# PixelTrip validation — 12 December 2026

## Current release

- Strict TypeScript checks and production Vite build passed.
- 25 core/backend/public-service tests passed.
- 12 browser cases passed: six flows each at desktop 1440×1000 and mobile 390×844.
- UI coverage includes navigation/theme/command palette, responsive width, location markers and map zoom, route editing, budget calculations, local save/reload, itinerary editing, real JSON downloads, refusal of GPS export without geometry, provider errors, hotel-search parameters, unverified offer import, automatic mapped day-trip generation, path drawing, forecast rendering and GPX download.
- PixelID email/password sign-in and explicit cloud upload are exercised with mocked Supabase Auth and REST responses. No real passwords or provider credentials are in test files.
- Core tests cover source-grounded activities and locks, correct foot routing graph, invalid coordinates, safe share links, XML escaping, calendar rollover, HTTPS links, backend origin/auth/rate-limit failures and AI provider fallback.

## Live checks

- Photon returned Sydney matches with CORS enabled.
- FOSSGIS pedestrian routing returned an actual 875.2 m path between the Town Hall and Darling Harbour checkpoints, with CORS enabled.
- Open-Meteo returned Sydney's current temperature with CORS enabled.
- A live automatic map-based Sydney plan produced Darling Harbour → Barangaroo Reserve → Dawes Point, Harbour Bridge. The public routing service returned a 3,456.6 m foot path with 218 geometry points and the weather request succeeded.
- The community POI service returned no usable result during this check, so the Sydney result used explicitly labelled curated checkpoints; no restaurant, opening-hour or event claim was invented. Public-service failures remain possible.

## Database checks

- Inspected the existing shared PixelID/PixelFlow Supabase project before adding the separate `public.pixeltrip_trips` table.
- Applied owner-based SELECT/INSERT/UPDATE/DELETE RLS policies and revoked anonymous table access.
- A database transaction inserted a test row, verified the owner could read it, verified another subject saw zero rows, then rolled the transaction back. Result: `owner_read_passed_cross_user_denied_rolled_back`.
- A subsequent security advisor check reported the existing project-level leaked-password-protection warning; it reported no new table-policy warning. Unrelated auth settings were not changed.
- A live owner login/upload from the deployed app is still unverified without the user's credentials.

## Still unverified or unavailable

- AI is not active without a deployed secure gateway and configured runtime key. A created Groq key is not the same as a connected service; its one-time clipboard transfer did not succeed.
- Cloudflare account access and secure key replacement remain setup steps. No private API key was committed or embedded in the frontend.
- No live Skyscanner/Booking.com price feed, booking engine, collaboration, price-alert worker or unrestricted public-service capacity is claimed.
- Automated browser tests mock external providers for repeatability. They do not guarantee provider uptime or correctness; the live probes above are separate evidence.

The GitHub workflow runs the build, core tests and browser suite before deployment. See README for service policies and remaining limits.

## Standalone gateway deployment checks

The main Worker entrypoint is now `worker/gateway.mjs`. Six additional gateway tests cover secret redaction in health responses, origin rejection, fail-closed native limit configuration, rate-limit rejection, grounded IDs/locks, server-side Groq authorization and a successful grounded AI plan using mocked upstream data. The frontend preserves public-service routes/weather and shared storage even with an AI endpoint configured. All 25 core checks and the 12 desktop/mobile cases passed after the transport change. Live AI still needs the private runtime secret.

## Cached flight fare integration

Added missing-token/input validation, provider price preservation, route/month/freshness filtering, token non-disclosure and independent rate-limit checks. Production build passes. Live fare verification requires a Travelpayouts account token; no live fare success claimed before activation.
