import { test, expect } from "./fixtures";
test.use({ profileLocale: "fr-FR" });
const ai = {
  available: true,
  provider: "Local Qwen3",
  topics: {
    cafe: "At the café",
    festival: "Festival",
    directions: "Directions",
  },
};
const wallet = (available = 3) => ({
  balance: available,
  available,
  held: 0,
  ownedPacks: [],
  catalog: [],
  pack: { id: "conversation-50", credits: 50, cents: 299, currency: "usd" },
  history: [{ kind: "starter", delta: 3, created: 1 }],
  purchases: [],
  ai,
});
test("free introduction, English and hints keep the same three credits", async ({
  page,
}) => {
  await page.goto("/conversations?topic=cafe");
  await expect(
    page.getByText("3 trial / saved replies available", { exact: true }),
  ).toBeVisible();
  await page
    .getByRole("button", { name: "Meet Noé · free introduction" })
    .click();
  await expect(page.getByRole("heading", { name: "You & Noé" })).toBeVisible();
  await page.getByRole("button", { name: "Help me answer · free" }).click();
  await expect(
    page.getByText("Je m’appelle… · My name is…", { exact: true }),
  ).toBeVisible();
  await expect(
    page.getByText("3 trial / saved replies available", { exact: true }),
  ).toBeVisible();
  await page.reload();
  await expect(page.getByRole("heading", { name: "You & Noé" })).toBeVisible();
});
test("credit details preserve balances while new pricing is deferred", async ({
  page,
}) => {
  await page.goto("/conversations?topic=cafe");
  await page
    .getByRole("button", { name: /3 trial \/ saved replies · Details/ })
    .click();
  await expect(
    page.getByRole("heading", { name: "Learn with a one-time Mission." }),
  ).toBeVisible();
  await expect(page.getByRole("button", { name: /Buy.*credits/ })).toHaveCount(
    0,
  );
  await expect(
    page.getByRole("link", { name: "Continue my journey →" }),
  ).toHaveAttribute("href", "/journey");
});
test("sending shows the saved reply, English meaning and one exact debit", async ({
  page,
}) => {
  let balance = 3;
  await page.route("**/api/credits", (r) =>
    r.fulfill({ json: { ok: true, data: wallet(balance) } }),
  );
  await page.route("**/api/conversations/reply", async (r) => {
    const b = r.request().postDataJSON();
    balance = 2;
    await r.fulfill({
      json: {
        ok: true,
        data: {
          id: b.conversationId,
          locale: "fr-FR",
          topic: "cafe",
          turns: [
            {
              id: b.requestId,
              text: b.text,
              modality: "text",
              reply: "Bonjour ! Un café ?",
              english: "Hello! A coffee?",
              hint: "Oui, merci. · Yes, thanks.",
            },
          ],
          wallet: wallet(2),
        },
      },
    });
  });
  await page.goto("/conversations?topic=cafe");
  await page
    .getByRole("button", { name: "Meet Noé · free introduction" })
    .click();
  await page.getByLabel("Your reply", { exact: true }).fill("Bonjour moi Sam");
  await page
    .getByRole("button", { name: "Send · 1 credit", exact: true })
    .click();
  await expect(
    page.getByText("Bonjour ! Un café ?", { exact: true }),
  ).toBeVisible();
  await expect(
    page.getByText("Hello! A coffee?", { exact: true }),
  ).toBeVisible();
  await expect(
    page.getByText("2 trial / saved replies available", { exact: true }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Help me answer · free" }).click();
  await expect(
    page.getByText("Oui, merci. · Yes, thanks.", { exact: true }),
  ).toBeVisible();
});
test("a lost reply retries the exact payload and request id", async ({
  page,
}) => {
  await page.route("**/api/credits", (r) =>
    r.fulfill({ json: { ok: true, data: wallet() } }),
  );
  const bodies: unknown[] = [];
  await page.route("**/api/conversations/reply", async (r) => {
    const b = r.request().postDataJSON();
    bodies.push(b);
    if (bodies.length === 1) return r.abort();
    await r.fulfill({
      json: {
        ok: true,
        data: {
          id: b.conversationId,
          locale: "fr-FR",
          topic: "cafe",
          turns: [
            {
              id: b.requestId,
              text: b.text,
              modality: "text",
              reply: "Bonjour !",
              english: "Hello!",
              hint: "Merci · Thanks",
            },
          ],
          wallet: wallet(2),
        },
      },
    });
  });
  await page.goto("/conversations?topic=cafe");
  await page
    .getByRole("button", { name: "Meet Noé · free introduction" })
    .click();
  await page.getByLabel("Your reply", { exact: true }).fill("Bonjour");
  await page
    .getByRole("button", { name: "Send · 1 credit", exact: true })
    .click();
  await page
    .getByRole("button", { name: "Retry saved reply · no duplicate charge" })
    .click();
  await expect(
    page.getByText("2 trial / saved replies available", { exact: true }),
  ).toBeVisible();
  expect(bodies).toHaveLength(2);
  expect(bodies[0]).toEqual(bodies[1]);
});
test("payment query alone never grants credits", async ({ page }) => {
  await page.route("**/api/credits", (r) =>
    r.fulfill({
      json: {
        ok: true,
        data: {
          ...wallet(),
          purchases: [{ id: "pending", status: "pending", credits: 0 }],
        },
      },
    }),
  );
  await page.goto("/conversations?payment=pending");
  await expect(
    page.getByText("3 trial / saved replies available", { exact: true }),
  ).toBeVisible({ timeout: 20000 });
  await expect(page.getByText(/Payment hasn’t been confirmed/)).toBeVisible();
});
test("empty credits prevent sends and offer both top-up and free gameplay", async ({
  page,
}) => {
  await page.route("**/api/credits", (r) =>
    r.fulfill({ json: { ok: true, data: wallet(0) } }),
  );
  await page.goto("/conversations?topic=cafe");
  await page
    .getByRole("button", { name: "Meet Noé · free introduction" })
    .click();
  await expect(
    page.getByRole("heading", {
      name: "Your trial replies are complete.",
    }),
  ).toBeVisible();
  await page.getByLabel("Your reply", { exact: true }).fill("Bonjour");
  await expect(
    page.getByRole("button", { name: "Send · 1 credit", exact: true }),
  ).toBeDisabled();
  await expect(
    page.getByRole("link", { name: "Keep learning free" }),
  ).toHaveAttribute("href", "/france");
});
for (const width of [390, 320])
  test(`credits and conversation layout fits ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 844 });
    await page.goto("/conversations?topic=cafe");
    await page
      .getByRole("button", { name: /3 trial \/ saved replies · Details/ })
      .click();
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);
  });
test("guest and tampered payment inputs cannot buy credits", async ({
  request,
  page,
}) => {
  const r = await page.request.post("/api/credits/checkout", {
    headers: { Origin: "http://127.0.0.1:41793" },
    data: {
      requestId: crypto.randomUUID(),
      pack: "conversation-50",
      credits: 9999,
      amount: 1,
    },
  });
  expect(r.status()).toBe(400);
  expect((await request.get("/api/credits")).status()).toBe(401);
  const w = await page.request.get("/api/credits");
  expect((await w.json()).data.available).toBe(3);
});

test("payment return recovers automatically while the webhook owns the billing lease", async ({
  page,
}) => {
  let calls = 0;
  await page.route("**/api/credits", (r) => {
    calls++;
    return calls < 3
      ? r.fulfill({
          status: 409,
          json: {
            ok: false,
            error: {
              code: "BILLING_BUSY",
              message: "Billing is updating. Try again shortly.",
            },
          },
        })
      : r.fulfill({
          json: {
            ok: true,
            data: {
              ...wallet(53),
              purchases: [{ id: "paid", status: "paid", credits: 50 }],
            },
          },
        });
  });
  await page.goto("/conversations?payment=pending");
  await expect(
    page.getByText("53 trial / saved replies available", { exact: true }),
  ).toBeVisible();
  await expect(
    page.getByText(/Payment confirmed. Your practice credits/),
  ).toBeVisible();
  expect(calls).toBe(3);
});
test("new top-up creation is paused without changing an existing balance", async ({
  page,
}) => {
  const before = (await (await page.request.get("/api/credits")).json()).data
    .available;
  const r = await page.request.post("/api/credits/checkout", {
    headers: { Origin: "http://127.0.0.1:41793" },
    data: { requestId: crypto.randomUUID(), pack: "conversation-50" },
  });
  expect(r.status()).toBe(410);
  expect((await r.json()).error.code).toBe("PRICING_PENDING");
  expect(
    (await (await page.request.get("/api/credits")).json()).data.available,
  ).toBe(before);
});
