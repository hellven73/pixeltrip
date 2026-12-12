import { test, expect } from "@playwright/test";
async function nav(page: any, name: string) {
  if (await page.getByRole("button", { name: "Toggle navigation" }).isVisible())
    await page.getByRole("button", { name: "Toggle navigation" }).click();
  await page.getByRole("button", { name, exact: true }).click();
}
test.beforeEach(async ({ page }) => {
  await page.route(
    /images\.unsplash\.com|fonts\.googleapis\.com|tile\.openstreetmap\.org/,
    (r) => r.abort(),
  );
  await page.route(/\/(route|health)$/, (route) =>
    route.fulfill({
      status: 503,
      contentType: "application/json",
      body: JSON.stringify({
        error: "The planning service is not connected in this test.",
      }),
    }),
  );
  await page.route(/routing\.openstreetmap\.de/, (r) =>
    r.fulfill({ status: 503, body: "Unavailable" }),
  );
  await page.route("https://pixeltrip-api.wgrblx.workers.dev/**", (r) =>
    r.fulfill({
      status: r.request().url().endsWith("/health") ? 200 : 503,
      json: r.request().url().endsWith("/health")
        ? { ai: false, routing: false, cloud: false, places: true }
        : { error: "AI deliberately disabled in public-mode tests" },
    }),
  );
  await page.goto("/");
});
test("home, navigation, palette and responsive layout", async ({ page }) => {
  await expect(
    page.getByRole("heading", { name: /Your next adventure/ }),
  ).toBeVisible();
  await expect(page.locator("body")).not.toHaveJSProperty("scrollWidth", 0);
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
  await page.getByRole("button", { name: "Toggle colour theme" }).click();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  await page.keyboard.press("Control+k");
  await page.getByRole("textbox", { name: "Search commands" }).fill("Travel");
  await page
    .getByRole("button", { name: "Travel search", exact: true })
    .last()
    .click();
  await expect(
    page.getByRole("heading", { name: /All the possibilities/ }),
  ).toBeVisible();
});
test("manual route, budget, save and restore", async ({ page }) => {
  await page.getByRole("button", { name: "Plan a day out" }).click();
  await expect(page.getByText("Town Hall Station, Sydney")).toBeVisible();
  await expect(page.locator(".leaflet-marker-icon")).toHaveCount(4);
  await page.getByRole("button", { name: "Zoom in", exact: true }).click();
  await page.getByRole("button", { name: "Budget", exact: true }).click();
  await page.getByRole("textbox", { name: "Expense name" }).fill("Lunch");
  await page.getByRole("spinbutton", { name: "Expense amount" }).fill("40");
  await page.getByRole("button", { name: "Add expense" }).click();
  await expect(page.getByText("$20.00 per person")).toBeVisible();
  await page.getByRole("button", { name: "Save trip", exact: true }).click();
  await nav(page, "My trips");
  await expect(
    page.getByRole("heading", { name: "Sydney harbour afternoon" }),
  ).toBeVisible();
  await page.reload();
  await nav(page, "My trips");
  await page.getByRole("button", { name: "Open trip", exact: true }).click();
  await page.getByRole("button", { name: "Route builder" }).click();
  await expect(page.getByText("Town Hall Station, Sydney")).toBeVisible();
});
test("manual activity and exports work; provider failure gives clear error", async ({
  page,
}) => {
  await page.getByRole("button", { name: "Plan a day out" }).click();
  await page
    .getByRole("button", { name: "Add Town Hall Station, Sydney to itinerary" })
    .click();
  await page.getByRole("button", { name: "Itinerary", exact: true }).click();
  await expect(
    page.getByRole("heading", { name: "Town Hall Station, Sydney" }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Export & share" }).click();
  const download = page.waitForEvent("download");
  await page.getByRole("button", { name: "Full trip JSON" }).click();
  expect((await download).suggestedFilename()).toBe("pixeltrip-backup.json");
  await page.getByRole("button", { name: "GPX route" }).click();
  await expect(page.getByRole("alert")).toContainText("Calculate a route");
  await page.getByRole("button", { name: "Close dialog" }).click();
  await page.getByRole("button", { name: "Route builder" }).click();
  await page.getByRole("button", { name: "Calculate route" }).click();
  await expect(page.getByRole("alert")).toContainText(
    "provider is unavailable",
  );
});
test("hotel searches retain fields and manual offers are clearly labelled", async ({
  page,
}) => {
  await nav(page, "Travel search");
  await page.getByRole("button", { name: "Hotels", exact: true }).click();
  await page.getByLabel("Destination", { exact: true }).fill("Tokyo");
  await expect(
    page.getByRole("link", { name: "Search provider" }).first(),
  ).toHaveAttribute("href", /ss=Tokyo/);
  await page.getByRole("button", { name: "Add an offer" }).click();
  await page.getByLabel("Provider", { exact: true }).fill("Example hotel");
  await page.getByLabel("Booking link").fill("https://www.booking.com/");
  await page.getByLabel("Total amount").fill("120");
  await page.getByRole("button", { name: "Add to comparison" }).click();
  await expect(page.getByText("Manually imported · unverified")).toBeVisible();
});
test("automatic mapped itinerary, route, weather and GPS export work without keys", async ({
  page,
}) => {
  await page.route(/photon\.komoot\.io/, (r) =>
    r.fulfill({
      json: {
        features: [
          {
            properties: {
              osm_type: "N",
              osm_id: 1,
              name: "Sydney",
              country: "Australia",
            },
            geometry: { coordinates: [151.2, -33.86] },
          },
        ],
      },
    }),
  );
  await page.route(/overpass-api\.de/, (r) =>
    r.fulfill({
      json: {
        elements: [
          {
            id: 11,
            type: "node",
            lat: -33.86,
            lon: 151.2,
            tags: { name: "Mapped Park", leisure: "park" },
          },
          {
            id: 12,
            type: "node",
            lat: -33.861,
            lon: 151.201,
            tags: { name: "Mapped Museum", tourism: "museum" },
          },
          {
            id: 13,
            type: "node",
            lat: -33.862,
            lon: 151.202,
            tags: { name: "Mapped Cafe", amenity: "cafe" },
          },
        ],
      },
    }),
  );
  await page.route(/api\.open-meteo\.com/, (r) =>
    r.fulfill({
      json: {
        timezone: "Australia/Sydney",
        current: { temperature_2m: 24, time: "2026-12-12T12:00" },
        daily: {
          time: ["2026-12-12"],
          temperature_2m_max: [27],
          precipitation_probability_max: [10],
          sunrise: ["2026-12-12T05:30"],
          sunset: ["2026-12-12T20:00"],
          uv_index_max: [9],
        },
      },
    }),
  );
  await page.route(/routing\.openstreetmap\.de/, (r) =>
    r.fulfill({
      json: {
        code: "Ok",
        waypoints: [{ distance: 1 }, { distance: 1 }, { distance: 1 }],
        routes: [
          {
            geometry: {
              coordinates: [
                [151.2, -33.86],
                [151.201, -33.861],
                [151.202, -33.862],
              ],
            },
            distance: 1500,
            duration: 1200,
          },
        ],
      },
    }),
  );
  await page
    .getByRole("textbox", { name: "Describe your trip" })
    .fill("Plan a scenic walk in Sydney with parks and food");
  await page.getByRole("button", { name: "Let’s plan it" }).click();
  await expect(page.getByText("1.50 km")).toBeVisible({ timeout: 30000 });
  await expect(page.locator(".leaflet-overlay-pane path")).toBeVisible();
  await expect(page.getByText("Australia/Sydney")).toBeVisible();
  await page.getByRole("button", { name: "Export & share" }).click();
  const dl = page.waitForEvent("download");
  await page.getByRole("button", { name: "GPX route" }).click();
  expect((await dl).suggestedFilename()).toBe("pixeltrip-route.gpx");
});
test("PixelID login and explicit cloud upload use the shared account service", async ({
  page,
}) => {
  const payload = {
    sub: "00000000-0000-0000-0000-000000000002",
    role: "authenticated",
    aud: "authenticated",
    iat: Math.floor(Date.now() / 1000),
    exp: Math.floor(Date.now() / 1000) + 3600,
  };
  const token =
    Buffer.from(JSON.stringify({ alg: "HS256", typ: "JWT" })).toString(
      "base64url",
    ) +
    "." +
    Buffer.from(JSON.stringify(payload)).toString("base64url") +
    ".test-signature";
  const account = {
    id: payload.sub,
    aud: "authenticated",
    role: "authenticated",
    email: "test@example.invalid",
    app_metadata: { provider: "email", providers: ["email"] },
    user_metadata: {},
    created_at: "2026-12-12T00:00:00Z",
  };
  await page.route("**/auth/v1/token?grant_type=password", (r) =>
    r.fulfill({
      json: {
        access_token: token,
        token_type: "bearer",
        expires_in: 3600,
        expires_at: payload.exp,
        refresh_token: "test-refresh",
        user: account,
      },
    }),
  );
  await page.route("**/auth/v1/user", (r) => r.fulfill({ json: account }));
  let uploaded = false;
  await page.route("**/rest/v1/pixeltrip_trips*", (r) => {
    if (r.request().method() === "POST") {
      uploaded = true;
      const body = r.request().postDataJSON();
      expect(body.owner).toBe(account.id);
      expect(body.data.places.length).toBe(4);
    }
    return r.fulfill({
      status: r.request().method() === "POST" ? 201 : 200,
      json: [],
    });
  });
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await page.getByLabel("Email", { exact: true }).fill("test@example.invalid");
  await page.getByLabel("Password", { exact: true }).fill("test-password");
  await page
    .getByRole("button", { name: "Sign in to PixelID", exact: true })
    .click();
  await expect(
    page.getByRole("button", { name: "My account", exact: true }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Plan a day out" }).click();
  await nav(page, "My trips");
  await page
    .getByRole("button", { name: "Upload current trip", exact: true })
    .click();
  await expect(
    page.getByText("Current trip uploaded to your private cloud storage."),
  ).toBeVisible();
  expect(uploaded).toBe(true);
});
