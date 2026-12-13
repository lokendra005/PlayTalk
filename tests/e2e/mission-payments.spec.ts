import { test, expect } from "./fixtures";
test.use({ profileLocale: "fr-FR" });
const waiver = {
  text: "I want access to this Mission to start now. I understand that by starting now I lose my 14-day right of withdrawal.",
  version: "2026-12-demo-v1",
};
const reward = {
  id: "reward-1",
  code: "FINISH-ABC123",
  percent: 25,
  expires: 1950000000,
  used: false,
};
const order = {
  id: "order-1",
  slug: "france-arrival-sprint",
  status: "paid",
  kind: "self",
  waiver_at: null,
  paid_at: 1800000000,
  canWithdraw: true,
  receipt: {
    mission: "France Arrival Sprint",
    waiver: null,
    waiverAt: null,
    guarantee: "No official certificate.",
    reward: "Finish a Mission → 25% off your next one, issued by Stripe.",
  },
  stripe: {
    amount: 1425,
    currency: "eur",
    method: "card",
    tax: 225,
    promotion: "FINISH-ABC123",
    receiptUrl: "https://pay.stripe.com/receipts/test-receipt",
    reference: "AbCd1234",
    refundStatus: null,
  },
  gift: null,
};
const offer = () => ({
  mission: {
    slug: "france-arrival-sprint",
    title: "France Arrival Sprint",
    goal: "travel",
    amount: 1900,
    currency: "eur",
  },
  checkpoints: ["travel-hello"],
  enrollment: null,
  orders: [],
  rewards: [],
  access: false,
  enabled: true,
  demo: true,
  waiver,
});
test("Mission offer keeps waiver unchecked and replaces the old wallet and deadline", async ({
  page,
}) => {
  await page.route("**/api/missions/france-arrival-sprint", (r) =>
    r.fulfill({ json: { ok: true, data: offer() } }),
  );
  await page.goto("/missions/france-arrival-sprint");
  await expect(
    page.getByText("ONE MISSION · YOURS FOREVER · NO SUBSCRIPTION", {
      exact: true,
    }),
  ).toBeVisible();
  await expect(page.getByRole("checkbox")).not.toBeChecked();
  await expect(
    page.getByText(/€5|Mission wallet|deadline|21 days/),
  ).toHaveCount(0);
  await expect(
    page.getByRole("link", { name: "Rewards & receipts", exact: true }),
  ).toHaveAttribute("href", "/account/withdraw");
});
test("Gift form sends recipient and message without taking the learner waiver", async ({
  page,
}) => {
  await page.route("**/api/missions/france-arrival-sprint", (r) =>
    r.fulfill({ json: { ok: true, data: offer() } }),
  );
  let input: Record<string, unknown> = {};
  await page.route("**/api/checkout/mission", (r) => {
    input = r.request().postDataJSON();
    return r.fulfill({ json: { ok: true, data: { completed: true } } });
  });
  await page.goto("/missions/france-arrival-sprint");
  await page
    .getByRole("button", { name: "Gift this Mission", exact: true })
    .click();
  await page
    .getByLabel("Recipient email", { exact: true })
    .fill("friend@example.com");
  await page
    .getByLabel("Message (optional)", { exact: true })
    .fill("Enjoy your French journey!");
  await expect(page.getByRole("checkbox")).toHaveCount(0);
  await page
    .getByRole("button", { name: "Gift through Stripe", exact: true })
    .click();
  await expect
    .poll(() => input)
    .toEqual({
      missionSlug: "france-arrival-sprint",
      waiverAccepted: false,
      waiverTextVersion: waiver.version,
      recipientEmail: "friend@example.com",
      message: "Enjoy your French journey!",
    });
});
test("Paid success shows Stripe-backed facts and a shareable gift", async ({
  page,
}) => {
  const paid = {
    ...offer(),
    orders: [
      {
        ...order,
        kind: "gift",
        canWithdraw: false,
        gift: {
          code: "GIFT-ABC123",
          link: "http://127.0.0.1:41793/redeem?code=GIFT-ABC123",
          redeemed: false,
        },
      },
    ],
  };
  await page.route("**/api/missions/france-arrival-sprint", (r) =>
    r.fulfill({ json: { ok: true, data: paid } }),
  );
  await page.goto("/missions/france-arrival-sprint/welcome");
  await expect(
    page.getByRole("heading", { name: "Paid with Stripe", exact: true }),
  ).toBeVisible();
  const panel = page.getByRole("region", {
    name: "Powered by Stripe",
    exact: true,
  });
  await expect(panel).toContainText("€14.25");
  await expect(panel).toContainText("EUR");
  await expect(panel).toContainText("€2.25");
  await expect(panel).toContainText("card");
  await expect(panel).toContainText("AbCd1234");
  await expect(
    panel.getByRole("link", { name: "View Stripe receipt ↗" }),
  ).toHaveAttribute("href", order.stripe.receiptUrl);
  await expect(page.getByText("GIFT-ABC123", { exact: true })).toBeVisible();
  await expect(
    page.getByRole("link", { name: /redeem\?code=GIFT-ABC123/ }),
  ).toHaveAttribute("href", /\/redeem\?code=GIFT-ABC123$/);
});
test("Rewards page restores another browser using email and order reference", async ({
  page,
}) => {
  await page.route("**/api/account/withdraw", (r) =>
    r.fulfill({
      json: { ok: true, data: { orders: [order], rewards: [reward] } },
    }),
  );
  let input: unknown;
  await page.route("**/api/purchases/restore", (r) => {
    input = r.request().postDataJSON();
    return r.fulfill({
      json: {
        ok: true,
        data: { restored: true, missionSlug: "france-arrival-sprint" },
      },
    });
  });
  await page.route("**/api/missions/france-arrival-sprint", (r) =>
    r.fulfill({ json: { ok: true, data: offer() } }),
  );
  await page.goto("/account/withdraw");
  await expect(
    page.getByRole("heading", { name: "Rewards & receipts", exact: true }),
  ).toBeVisible();
  await expect(
    page.getByRole("strong").filter({ hasText: "FINISH-ABC123" }),
  ).toBeVisible();
  await page
    .getByLabel("Checkout email", { exact: true })
    .fill("buyer@example.com");
  await page.getByLabel("Order reference", { exact: true }).fill("AbCd1234");
  await page
    .getByRole("button", { name: "Restore my purchase", exact: true })
    .click();
  await expect(page).toHaveURL(/\/missions\/france-arrival-sprint$/);
  expect(input).toEqual({ email: "buyer@example.com", reference: "AbCd1234" });
});
test("Gift code prefills and a used code stays on the form with clear feedback", async ({
  page,
}) => {
  let input: unknown;
  await page.route("**/api/gifts/redeem", (r) => {
    input = r.request().postDataJSON();
    return r.fulfill({
      status: 409,
      json: {
        ok: false,
        error: {
          code: "GIFT_USED",
          message: "This gift code has already been redeemed.",
        },
      },
    });
  });
  await page.goto("/redeem?code=GIFT-ABC123");
  await expect(page.getByLabel("Gift code", { exact: true })).toHaveValue(
    "GIFT-ABC123",
  );
  await expect(page.getByRole("checkbox")).not.toBeChecked();
  await page
    .getByRole("button", { name: "Redeem my Mission", exact: true })
    .click();
  await expect(
    page.getByRole("alert").filter({ hasText: "already been redeemed" }),
  ).toContainText("already been redeemed");
  expect(input).toEqual({
    code: "GIFT-ABC123",
    waiverAccepted: false,
    waiverTextVersion: waiver.version,
  });
});
test("Eligible withdrawal displays Stripe refund status after a refresh", async ({
  page,
}) => {
  let refunded = false;
  await page.route("**/api/account/withdraw", (r) => {
    if (r.request().method() === "POST") {
      refunded = true;
      return r.fulfill({ json: { ok: true, data: { withdrawn: true } } });
    }
    return r.fulfill({
      json: {
        ok: true,
        data: {
          rewards: [],
          orders: [
            refunded
              ? {
                  ...order,
                  status: "withdrawn",
                  canWithdraw: false,
                  stripe: { ...order.stripe, refundStatus: "pending" },
                }
              : order,
          ],
        },
      },
    });
  });
  await page.goto("/account/withdraw");
  await page
    .getByRole("button", {
      name: "Withdraw & refund this payment",
      exact: true,
    })
    .click();
  await expect(
    page.getByText("Status: withdrawn", { exact: true }),
  ).toBeVisible();
  await page
    .getByText("Powered by Stripe · payment details", { exact: true })
    .click();
  await expect(
    page.getByRole("region", { name: "Powered by Stripe" }),
  ).toContainText("pending");
  await expect(
    page.getByRole("button", {
      name: "Withdraw & refund this payment",
      exact: true,
    }),
  ).toHaveCount(0);
});

test("Stripe panel keeps EUR tax separate from a localized USD payment", async ({
  page,
}) => {
  await page.route("**/api/missions/france-arrival-sprint", (r) =>
    r.fulfill({
      json: {
        ok: true,
        data: {
          ...offer(),
          orders: [
            {
              ...order,
              stripe: { ...order.stripe, currency: "usd", taxCurrency: "eur" },
            },
          ],
        },
      },
    }),
  );
  await page.goto("/missions/france-arrival-sprint/welcome");
  const panel = page.getByRole("region", {
    name: "Powered by Stripe",
    exact: true,
  });
  await expect(panel).toContainText("$14.25");
  await expect(panel).toContainText("USD");
  await expect(panel).toContainText("€2.25");
});

test("restored completed Mission shows authoritative progress without goal context", async ({
  page,
}) => {
  const completed = {
    ...offer(),
    checkpoints: [
      "travel-hello",
      "travel-arrival",
      "travel-customs",
      "travel-station",
      "travel-hotel",
      "travel-cafe",
    ],
    completedCheckpoints: 6,
    enrollment: {
      id: "enrollment-1",
      status: "completed",
      starts: 1800000000,
      completed: 1800001000,
    },
    orders: [order],
    rewards: [reward],
    access: true,
  };
  await page.route("**/api/missions/france-arrival-sprint", (r) =>
    r.fulfill({ json: { ok: true, data: completed } }),
  );
  await page.goto("/missions/france-arrival-sprint");
  await expect(
    page.getByRole("heading", { name: "Mission complete ✦", exact: true }),
  ).toBeVisible();
  await expect(
    page.getByText(
      "6/6 checkpoints · completed. Yours forever after access starts.",
      { exact: true },
    ),
  ).toBeVisible();
  await expect(
    page.getByRole("progressbar", { name: "Mission progress", exact: true }),
  ).toHaveAttribute("value", "6");
});

test("returning from abandoned Checkout cancels only the owned pending payment", async ({
  page,
}) => {
  let cancelled = false;
  let input: unknown;
  await page.route("**/api/missions/france-arrival-sprint", (r) =>
    r.fulfill({
      json: {
        ok: true,
        data: {
          ...offer(),
          orders: [
            {
              ...order,
              status: cancelled ? "cancelled" : "pending",
              paid_at: null,
              stripe: null,
              receipt: null,
              canWithdraw: false,
            },
          ],
        },
      },
    }),
  );
  await page.route("**/api/checkout/mission/cancel", (r) => {
    input = r.request().postDataJSON();
    cancelled = true;
    return r.fulfill({ json: { ok: true, data: { cancelled: true } } });
  });
  await page.goto("/missions/france-arrival-sprint?cancelled=1");
  await expect(
    page.getByText(
      "Checkout cancelled. No Mission was purchased from that checkout.",
      { exact: true },
    ),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Continue my Mission →", exact: true }),
  ).toHaveCount(0);
  await expect(
    page.getByRole("button", { name: "Resume secure checkout", exact: true }),
  ).toHaveCount(0);
  expect(input).toEqual({ orderId: order.id });
});
