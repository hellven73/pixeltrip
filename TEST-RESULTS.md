# PixelTrip validation

Validated 12 December 2026 in the implementation workspace.

- `npm run build`: passed strict TypeScript checks and production Vite build.
- `npm test`: 14 passed. Covers route geometry export, XML escaping, calendar rollover, checkpoint sharing without private fields, trip import validation, HTTPS link validation, booking parameter encoding, AI grounding and locks, route bounds, origin denial, missing credentials, unauthenticated cloud access, malformed JSON, rate limits, current HeiGIT routing adapter, AI fallback and weather-failure tolerance.
- `CHROMIUM_PATH=/tmp/chromium npx playwright test`: 8 passed across desktop (1440 × 1000) and mobile (390 × 844). Covers home/navigation/palette/theme and viewport overflow; manual route and budget editing; local save and reload; manual itinerary entries; actual JSON download; refusal to export GPS geometry without a path; missing-backend messaging; hotel search parameters and unverified offer imports.
- Browser network requests for photos, fonts and map tiles were intercepted during automated UI tests, so those checks do not prove public provider availability.
- AI, routing and failure tests use mocked upstream responses. No API credentials, registered OAuth client, D1 database or deployed Worker were available, so live AI generation, OAuth sign-in, cloud ownership round trips and paid/partner pricing have not been verified.
- The system Chromium wrapper had no executable and the standard Playwright browser download was denied. A temporary npm-distributed Chromium executable supplied the successful browser runs; it is not a project dependency.

Re-run tests after setting deployment variables. Verify a real OAuth round trip, expired/revoked sessions, separate-user cloud isolation, actual provider routing and map interactions before considering those services production-ready. GitHub Actions includes build, core checks and the desktop/mobile browser suite.
