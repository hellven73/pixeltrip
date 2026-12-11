import { test } from "node:test";
import assert from "node:assert/strict";
import {
  bookingLinks,
  mapsURL,
  routeExport,
  calendarExport,
  shareURL,
  parseShared,
  validateTrip,
  safeURL,
} from "../src/core.mjs";
import worker, { validateRoute, resolveActivities } from "../worker/index.mjs";
const p = { id: "node/1", name: "Place & <test>", lat: -33.86, lon: 151.2 };
const trip = {
  id: "test",
  name: "Private trip",
  destination: "Sydney",
  start: "2027-01-01",
  days: 1,
  travellers: 2,
  budget: 100,
  currency: "AUD",
  places: [p, { ...p, id: "node/2", lat: -33.87 }],
  activities: [
    {
      id: "a",
      place: p,
      day: 1,
      period: "Morning",
      note: "Test",
      locked: false,
    },
  ],
  expenses: [],
  route: null,
  checklist: ["Pack"],
  checked: [],
  journal: "Secret",
  updatedAt: new Date().toISOString(),
};
test("route exports require actual geometry", () =>
  assert.throws(() => routeExport(trip, "gpx"), /Calculate a route/));
test("GPS exports preserve provider geometry and escape XML", () => {
  const t = {
    ...trip,
    route: {
      coordinates: [
        [151.2, -33.86],
        [151.201, -33.861],
        [151.2, -33.87],
      ],
      provider: "test",
    },
  };
  assert.match(routeExport(t, "gpx"), /lat="-33.861" lon="151.201"/);
  assert.match(routeExport(t, "kml"), /Place &amp; &lt;test&gt;/);
  assert.equal(
    JSON.parse(routeExport(t, "geojson")).geometry.coordinates.length,
    3,
  );
});
test("calendar dates advance across month boundary", () => {
  const t = {
    ...trip,
    start: "2027-01-31",
    days: 2,
    activities: [{ ...trip.activities[0], day: 2 }],
  };
  assert.match(calendarExport(t), /DTSTART;VALUE=DATE:20270201/);
  assert.match(calendarExport(t), /DTEND;VALUE=DATE:20270202/);
});
test("shared links exclude private notes, budget and expenses", () => {
  const u = shareURL(trip, "https://hellven73.github.io/pixeltrip/");
  const t = parseShared(new URL(u).hash);
  assert.equal(t.places.length, 2);
  assert.equal(t.journal, undefined);
  assert.equal(t.budget, undefined);
  assert.equal(parseShared("#route=bogus"), null);
});
test("malformed imports and unsafe URLs are rejected", () => {
  assert.ok(validateTrip(trip));
  assert.equal(validateTrip({ ...trip, places: [{ ...p, lat: 999 }] }), false);
  assert.equal(safeURL("javascript:alert(1)"), null);
  assert.equal(safeURL("http://example.com"), null);
});
test("booking links encode user input and retain supported filters", () => {
  const result = bookingLinks({
    destination: "Tokyo & Kyoto",
    start: "2027-01-01",
    end: "2027-01-04",
    travellers: 4,
    category: "Hotels",
  });
  const u = new URL(result[0].url);
  assert.equal(u.searchParams.get("ss"), "Tokyo & Kyoto");
  assert.equal(u.searchParams.get("group_adults"), "4");
  assert.equal(u.searchParams.get("checkin"), "2027-01-01");
  const m = new URL(mapsURL(trip.places));
  assert.equal(m.searchParams.get("travelmode"), "walking");
});
test("AI cannot introduce nonexistent locations or move locked activities", () => {
  const candidates = [p, { ...p, id: "node/2" }];
  const result = resolveActivities(
    {
      activities: [
        { id: "invented", day: 1, period: "Morning" },
        { id: "node/1", day: 2, period: "Evening" },
        { id: "node/2", day: 1, period: "Afternoon" },
      ],
    },
    candidates,
    2,
    [{ id: p.id, day: 1, period: "Morning" }],
  );
  assert.equal(result.length, 2);
  assert.equal(result[0].place.id, p.id);
  assert.equal(result[0].locked, true);
  assert.equal(result[0].day, 1);
  assert.throws(
    () =>
      resolveActivities({ activities: [] }, candidates, 1, [
        { id: "missing", day: 1, period: "Morning" },
      ]),
    /locked/,
  );
});
test("invalid route inputs rejected before making provider requests", () => {
  assert.throws(() => validateRoute({ mode: "walking", places: [p] }));
  assert.throws(() => validateRoute({ mode: "transit", places: trip.places }));
  assert.throws(() =>
    validateRoute({ mode: "walking", places: [p, { lat: 0, lon: 999 }] }),
  );
});
const env = {
  REQUEST_LIMITER: { limit: async () => ({ success: true }) },
  AI_LIMITER: { limit: async () => ({ success: true }) },
};
const ctx = { waitUntil: () => {} };
const request = (path, body, origin = "https://hellven73.github.io") =>
  new Request("https://api.example.com" + path, {
    method: body ? "POST" : "GET",
    headers: {
      Origin: origin,
      ...(body ? { "Content-Type": "application/json" } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
  });
test("backend fails closed for hostile origins and missing configuration", async () => {
  assert.equal(
    (
      await worker.fetch(
        request("/health", null, "https://evil.example"),
        env,
        ctx,
      )
    ).status,
    403,
  );
  const health = await (
    await worker.fetch(request("/health"), env, ctx)
  ).json();
  assert.equal(health.ai, false);
  assert.equal(health.routing, false);
  const route = await worker.fetch(
    request("/route", { mode: "walking", places: trip.places }),
    env,
    ctx,
  );
  assert.equal(route.status, 503);
  assert.match((await route.json()).error, /key/);
});
test("unauthenticated cloud access and malformed JSON fail safely", async () => {
  const cloud = await worker.fetch(
    request("/trips"),
    {
      ...env,
      PIXELID_ISSUER: "https://example.supabase.co/auth/v1",
      PIXELID_CLIENT_ID: "x",
      PIXELID_PUBLISHABLE_KEY: "x",
      DB: {},
    },
    ctx,
  );
  assert.equal(cloud.status, 401);
  const malformed = await worker.fetch(
    new Request("https://api.example.com/route", { method: "POST", body: "{" }),
    env,
    ctx,
  );
  assert.equal(malformed.status, 400);
});
test("rate limited requests never reach upstream providers", async () => {
  const r = await worker.fetch(
    request("/route", { mode: "walking", places: trip.places }),
    { REQUEST_LIMITER: { limit: async () => ({ success: false }) } },
    ctx,
  );
  assert.equal(r.status, 429);
});
test("routing adapter uses current HeiGIT endpoint and returns only provider geometry", async () => {
  const original = globalThis.fetch;
  let seen;
  globalThis.fetch = async (url, options) => {
    seen = { url, body: JSON.parse(options.body) };
    return Response.json({
      features: [
        {
          geometry: {
            coordinates: [
              [151.2, -33.86],
              [151.21, -33.87],
            ],
          },
          properties: { summary: { distance: 1500, duration: 1200 } },
        },
      ],
    });
  };
  try {
    const r = await worker.fetch(
      request("/route", {
        mode: "walking",
        places: trip.places,
        circular: true,
      }),
      { ...env, HEIGIT_API_KEY: "test" },
      ctx,
    );
    const data = await r.json();
    assert.equal(r.status, 200);
    assert.match(
      seen.url,
      /api.heigit.org\/openrouteservice\/v2\/directions\/foot-walking\/geojson$/,
    );
    assert.equal(seen.body.coordinates.length, 3);
    assert.equal(data.distance, 1500);
    assert.equal(data.coordinates.length, 2);
    assert.ok(data.checkedAt);
  } finally {
    globalThis.fetch = original;
  }
});
test("AI itinerary grounding discards invented location IDs and handles weather failure", async () => {
  const original = globalThis.fetch;
  globalThis.fetch = async (url) => {
    if (String(url).includes("geocoding-api"))
      return Response.json({
        results: [
          { id: 1, name: "Sydney", latitude: -33.86, longitude: 151.2 },
        ],
      });
    if (String(url).includes("overpass"))
      return Response.json({
        elements: [
          {
            type: "node",
            id: 1,
            lat: -33.86,
            lon: 151.2,
            tags: { name: "Real Museum", tourism: "museum" },
          },
        ],
      });
    if (String(url).includes("generativelanguage"))
      return Response.json({
        candidates: [
          {
            content: {
              parts: [
                {
                  text: JSON.stringify({
                    name: "Museum day",
                    activities: [
                      { id: "node/1", day: 1, period: "Morning" },
                      { id: "invented", day: 1, period: "Evening" },
                    ],
                  }),
                },
              ],
            },
          },
        ],
      });
    return new Response("down", { status: 503 });
  };
  try {
    const r = await worker.fetch(
      request("/plan", { prompt: "Museums", destination: "Sydney", days: 1 }),
      { ...env, GEMINI_API_KEY: "test" },
      ctx,
    );
    const data = await r.json();
    assert.equal(r.status, 200);
    assert.equal(data.activities.length, 1);
    assert.equal(data.activities[0].place.name, "Real Museum");
    assert.equal(data.weather, null);
    assert.equal(data.activities[0].price, undefined);
  } finally {
    globalThis.fetch = original;
  }
});
test("AI provider failure falls back without accepting malformed data", async () => {
  const original = globalThis.fetch;
  let calls = 0;
  globalThis.fetch = async (url) => {
    calls++;
    if (String(url).includes("flash:"))
      return new Response("quota", { status: 429 });
    return Response.json({
      candidates: [
        {
          content: {
            parts: [
              {
                text: JSON.stringify({
                  intent: "search",
                  destination: "Tokyo",
                  category: "Flights",
                  days: 7,
                  travellers: 2,
                  start: "",
                }),
              },
            ],
          },
        },
      ],
    });
  };
  try {
    const r = await worker.fetch(
      request("/intent", { prompt: "cheap Tokyo flights" }),
      { ...env, GEMINI_API_KEY: "test" },
      ctx,
    );
    assert.equal(r.status, 200);
    assert.equal((await r.json()).destination, "Tokyo");
    assert.equal(calls, 2);
  } finally {
    globalThis.fetch = original;
  }
});
