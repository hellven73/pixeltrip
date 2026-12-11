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
test("manual activity and exports work; missing backend gives clear error", async ({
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
  await expect(page.getByRole("alert")).toContainText("not connected");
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
