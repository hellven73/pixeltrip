import { test } from "node:test";
import assert from "node:assert/strict";
import {
  publicRoute,
  publicAPI,
  assemblePlan,
  localIntent,
} from "../src/public-services.mjs";
const p = {
  id: "node/1",
  name: "Mapped Park",
  lat: -33.86,
  lon: 151.2,
  category: "park",
};
test("natural-language flight search uses destination after to", () => {
  const intent = localIntent(
    "Find cheap flights from Sydney to Tokyo for 4 people",
  );
  assert.equal(intent.destination, "Tokyo");
  assert.equal(intent.from, "Sydney");
  assert.equal(intent.travellers, 4);
  assert.equal(intent.intent, "search");
});
test("map-based planning selects real candidates and preserves locks", () => {
  const c = [
    p,
    { ...p, id: "node/2", name: "Museum", category: "museum", lat: -33.861 },
    { ...p, id: "node/3", name: "Cafe", category: "cafe", lat: -33.862 },
  ];
  const r = assemblePlan(
    {
      destination: "Sydney",
      days: 1,
      prompt: "parks and food",
      locked: [{ id: p.id, day: 1, period: "Morning" }],
    },
    c,
    p,
  );
  assert.equal(r.planningMode, "map-based");
  assert.equal(r.activities.length, 3);
  assert.equal(r.activities[0].locked, true);
  assert.equal(r.activities[1].place.category, "cafe");
  assert.equal(
    r.activities.some((a) => !c.includes(a.place)),
    false,
  );
  assert.throws(
    () => assemblePlan({ days: 1, locked: [{ id: "missing" }] }, c, p),
    /locked/,
  );
});
test("walking uses the actual foot graph and returns provider path", async () => {
  const f = globalThis.fetch;
  let target;
  globalThis.fetch = async (url) => {
    target = String(url);
    return Response.json({
      code: "Ok",
      waypoints: [{ distance: 1 }, { distance: 3 }],
      routes: [
        {
          geometry: {
            coordinates: [
              [151.2, -33.86],
              [151.201, -33.861],
              [151.2, -33.862],
            ],
          },
          distance: 420,
          duration: 330,
        },
      ],
    });
  };
  try {
    const r = await publicRoute({
      mode: "walking",
      places: [p, { ...p, lat: -33.862 }],
    });
    assert.match(target, /routed-foot\/route\/v1\/driving/);
    assert.equal(r.distance, 420);
    assert.equal(r.coordinates.length, 3);
    assert.match(r.provider, /FOSSGIS/);
  } finally {
    globalThis.fetch = f;
  }
});
test("invalid geometry requests are rejected before network use", async () => {
  await assert.rejects(
    publicRoute({ mode: "walking", places: [p] }),
    /checkpoints/,
  );
  await assert.rejects(
    publicRoute({ mode: "transit", places: [p, p] }),
    /Choose/,
  );
});
test("public mode reports non-AI planning and configured shared storage", async () => {
  const caps = await publicAPI("/health");
  assert.equal(caps.ai, false);
  assert.equal(caps.cloud, true);
  assert.equal(caps.routing, true);
  await assert.rejects(publicAPI("/trips"), /secure backend/);
});
