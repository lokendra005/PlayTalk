import { test, expect } from "./fixtures";
test.use({ authenticated: false });
test("pricing is guest-first and every country has the correct Sprint and Core", async ({
  page,
}) => {
  await page.goto("/pricing");
  await expect(
    page.getByRole("heading", {
      name: "Pick a plan. Keep it forever.",
      exact: true,
    }),
  ).toBeVisible();
  for (const [country, language, sprint, core, amount] of [
    [
      "France",
      "French",
      "france-arrival-sprint",
      "france-story-core",
      "€19.00",
    ],
    ["Spain", "Spanish", "spain-story-sprint", "spain-story-core", "€19.00"],
    [
      "Germany",
      "German",
      "germany-story-sprint",
      "germany-story-core",
      "€19.00",
    ],
    ["Japan", "Japanese", "japan-in-21-days", "japan-story-core", "€29.00"],
  ]) {
    await page.getByRole("button", { name: new RegExp(country) }).click();
    const plans = page.getByRole("region", {
      name: `${language} plans`,
      exact: true,
    });
    await expect(
      plans.getByRole("link", { name: "Explore Sprint →", exact: true }),
    ).toHaveAttribute("href", `/missions/${sprint}`);
    await expect(
      plans.getByRole("link", { name: "Explore Core →", exact: true }),
    ).toHaveAttribute("href", `/missions/${core}`);
    await expect(
      plans
        .locator("article")
        .filter({
          has: page.getByRole("heading", { name: "Sprint", exact: true }),
        }),
    ).toContainText(amount);
    await expect(
      plans.getByRole("button", {
        name: "Not available for purchase",
        exact: true,
      }),
    ).toBeDisabled();
  }
  await expect(
    page.getByText("Existing stories stay free.", { exact: false }),
  ).toBeVisible();
  await expect(page.getByLabel("Password", { exact: true })).toHaveCount(0);
});
for (const width of [1600, 390, 320])
  test(`pricing plans fit ${width}px without hiding payment choices`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 900 });
    await page.goto("/pricing?locale=de-DE");
    await expect(
      page.getByRole("link", { name: "Explore Core →", exact: true }),
    ).toHaveAttribute("href", "/missions/germany-story-core");
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);
    if (width === 1600)
      await expect(
        page.getByRole("link", { name: "Explore Sprint →", exact: true }),
      ).toBeInViewport();
  });
test("German owned Mission continues into its actual chapter and preserves language", async ({
  page,
}) => {
  const href = "/stories?edition=suitcase%3Ac1%3Ade-DE";
  await page.route("**/api/missions/germany-story-sprint", (r) =>
    r.fulfill({
      json: {
        ok: true,
        data: {
          mission: {
            slug: "germany-story-sprint",
            title: "Germany Story Sprint",
            goal: "travel",
            amount: 1900,
            currency: "eur",
            locale: "de-DE",
            tier: "sprint",
            country: "Germany",
            language: "German",
            source: "story",
            summary: "Your German story plan.",
          },
          checkpoints: ["story:suitcase:c1:de-DE"],
          completedCheckpoints: 0,
          plan: [
            {
              id: "story:suitcase:c1:de-DE",
              title: "The Missing Suitcase",
              skill: "Story chapter",
              href,
              completed: false,
            },
          ],
          enrollment: {
            id: "owned",
            status: "active",
            starts: 1800000000,
            completed: null,
          },
          orders: [],
          rewards: [],
          access: true,
          enabled: true,
          demo: true,
          waiver: {
            text: "Immediate access terms",
            version: "2026-12-demo-v1",
          },
        },
      },
    }),
  );
  await page.goto("/missions/germany-story-sprint");
  await expect(
    page.getByText("Germany · SPRINT", { exact: true }),
  ).toBeVisible();
  await page
    .getByRole("button", { name: "Continue my Mission →", exact: true })
    .click();
  await expect(page).toHaveURL(/edition=suitcase%3Ac1%3Ade-DE/);
  const state = await (await page.request.get("/api/goals")).json();
  expect(state.data.profile.locale).toBe("de-DE");
});
