import { test, expect } from "./fixtures";
test("monthly subscription checkout is retired for signed-in learners", async ({
  page,
}) => {
  const r = await page.request.post("/api/billing/checkout", {
    headers: { Origin: "http://127.0.0.1:41793" },
    data: {},
  });
  expect(r.status()).toBe(410);
  expect((await r.json()).error.code).toBe("SUBSCRIPTIONS_RETIRED");
});
test("pricing waits for the approved model without offering renewals", async ({
  page,
}) => {
  await page.goto("/stories?view=billing");
  await expect(
    page.getByRole("heading", { name: "Pay for the practice you need." }),
  ).toBeVisible();
  await expect(
    page.getByRole("heading", { name: "One goal. One Mission. One payment." }),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Continue to test checkout" }),
  ).toHaveCount(0);
  await expect(page.getByText("/ month", { exact: true })).toHaveCount(0);
});
test("an earlier paid test plan exposes management only and cannot open another subscription", async ({
  page,
}) => {
  await page.route("**/api/billing/status", (r) =>
    r.fulfill({
      json: {
        ok: true,
        data: {
          configured: true,
          plan: { baseCents: 799, included: 1, extraCents: 99, capCents: 99 },
          subscription: { status: "active", paidThrough: 1900000000 },
          used: 1,
          estimatedExtrasCents: 0,
          events: [],
        },
      },
    }),
  );
  await page.goto("/stories?view=billing");
  await expect(
    page.getByRole("button", { name: "Manage earlier test plan" }),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Continue to test checkout" }),
  ).toHaveCount(0);
});
