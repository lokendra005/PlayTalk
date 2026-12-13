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
const wallet = (remaining = 10) => ({
  limit: 10,
  remaining,
  used: 10 - remaining,
  held: 0,
  missionIncluded: false,
  resetsAt: 1900000000,
  ownedPacks: [],
  ai,
});
test("free introduction, English and hints keep today’s allowance", async ({
  page,
}) => {
  await page.goto("/conversations?topic=cafe");
  await expect(
    page.getByText("10 replies left today", { exact: true }),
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
    page.getByText("10 replies left today", { exact: true }),
  ).toBeVisible();
  await page.reload();
  await expect(page.getByRole("heading", { name: "You & Noé" })).toBeVisible();
});
test("daily allowance details explain fair use without credit balances", async ({
  page,
}) => {
  await page.goto("/conversations?topic=cafe");
  await page
    .getByRole("button", { name: /10 replies left today.*Details/ })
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
test("sending shows saved reply, English meaning and one daily use", async ({
  page,
}) => {
  let balance = 10;
  await page.route("**/api/conversations/allowance**", (r) =>
    r.fulfill({ json: { ok: true, data: wallet(balance) } }),
  );
  await page.route("**/api/conversations/reply", async (r) => {
    const b = r.request().postDataJSON();
    balance = 9;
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
          allowance: wallet(9),
        },
      },
    });
  });
  await page.goto("/conversations?topic=cafe");
  await page
    .getByRole("button", { name: "Meet Noé · free introduction" })
    .click();
  await page.getByLabel("Your reply", { exact: true }).fill("Bonjour moi Sam");
  await page.getByRole("button", { name: "Send reply", exact: true }).click();
  await expect(
    page.getByText("Bonjour ! Un café ?", { exact: true }),
  ).toBeVisible();
  await expect(
    page.getByText("Hello! A coffee?", { exact: true }),
  ).toBeVisible();
  await expect(
    page.getByText("9 replies left today", { exact: true }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Help me answer · free" }).click();
  await expect(
    page.getByText("Oui, merci. · Yes, thanks.", { exact: true }),
  ).toBeVisible();
});
test("a lost reply retries the exact payload and request id", async ({
  page,
}) => {
  await page.route("**/api/conversations/allowance**", (r) =>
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
          allowance: wallet(9),
        },
      },
    });
  });
  await page.goto("/conversations?topic=cafe");
  await page
    .getByRole("button", { name: "Meet Noé · free introduction" })
    .click();
  await page.getByLabel("Your reply", { exact: true }).fill("Bonjour");
  await page.getByRole("button", { name: "Send reply", exact: true }).click();
  await page
    .getByRole("button", { name: "Retry saved reply · counted once" })
    .click();
  await expect(
    page.getByText("9 replies left today", { exact: true }),
  ).toBeVisible();
  expect(bodies).toHaveLength(2);
  expect(bodies[0]).toEqual(bodies[1]);
});
test("payment query alone never changes daily allowance", async ({ page }) => {
  await page.route("**/api/conversations/allowance**", (r) =>
    r.fulfill({ json: { ok: true, data: wallet() } }),
  );
  await page.goto("/conversations?payment=pending");
  await expect(
    page.getByText("10 replies left today", { exact: true }),
  ).toBeVisible();
  await expect(page.getByText("Credit activity", { exact: true })).toHaveCount(
    0,
  );
});
test("daily limit prevents sends while free gameplay stays available", async ({
  page,
}) => {
  await page.route("**/api/conversations/allowance**", (r) =>
    r.fulfill({ json: { ok: true, data: wallet(0) } }),
  );
  await page.goto("/conversations?topic=cafe");
  await page
    .getByRole("button", { name: "Meet Noé · free introduction" })
    .click();
  await expect(
    page.getByRole("heading", {
      name: "Today’s practice is complete.",
    }),
  ).toBeVisible();
  await page.getByLabel("Your reply", { exact: true }).fill("Bonjour");
  await expect(
    page.getByRole("button", { name: "Send reply", exact: true }),
  ).toBeDisabled();
  await expect(
    page.getByRole("link", { name: "Keep learning free" }),
  ).toHaveAttribute("href", "/france");
});
for (const width of [390, 320])
  test(`daily allowance and conversation layout fits ${width}px`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 844 });
    await page.goto("/conversations?topic=cafe");
    await page
      .getByRole("button", { name: /10 replies left today.*Details/ })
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
  expect((await w.json()).data.remaining).toBe(10);
});

test("daily allowance refresh recovers from a billing lease retry", async ({
  page,
}) => {
  let calls = 0;
  await page.route("**/api/conversations/allowance**", (r) => {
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
      : r.fulfill({ json: { ok: true, data: wallet() } });
  });
  await page.goto("/conversations");
  await expect(
    page.getByText("10 replies left today", { exact: true }),
  ).toBeVisible();
  expect(calls).toBeGreaterThanOrEqual(3);
});
test("new top-ups stay retired without changing daily allowance", async ({
  page,
}) => {
  const before = (await (await page.request.get("/api/credits")).json()).data
    .remaining;
  const r = await page.request.post("/api/credits/checkout", {
    headers: { Origin: "http://127.0.0.1:41793" },
    data: { requestId: crypto.randomUUID(), pack: "conversation-50" },
  });
  expect(r.status()).toBe(410);
  expect((await r.json()).error.code).toBe("PRICING_PENDING");
  expect(
    (await (await page.request.get("/api/credits")).json()).data.remaining,
  ).toBe(before);
});
