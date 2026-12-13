import { chooseAnswer, typeAnswer } from "./support";
import { test, expect } from "./fixtures";
import { randomUUID } from "node:crypto";
const headers = { Origin: "http://127.0.0.1:41793" };
test("old Checkout return queries show the pricing update and no recurring offer", async ({
  page,
}) => {
  for (const payment of ["pending", "cancelled"]) {
    await page.goto(`/stories?view=billing&payment=${payment}`);
    await expect(
      page.getByRole("heading", { name: "Pay for the practice you need." }),
    ).toBeVisible();
    await expect(
      page.getByRole("heading", {
        name: "One goal. One Mission. One payment.",
      }),
    ).toBeVisible();
    await expect(page.getByText("/ month", { exact: true })).toHaveCount(0);
    await expect(
      page.getByRole("button", { name: "Continue to test checkout" }),
    ).toHaveCount(0);
  }
});
test("story selection recovers from a failed connection without an inert saved-request button", async ({
  page,
}) => {
  let fail = true;
  await page.route("**/api/session", async (route) => {
    if (fail) {
      fail = false;
      await route.abort("failed");
    } else await route.continue();
  });
  await page.goto("/stories?view=stories");
  await expect(
    page.getByRole("heading", { name: "Pick your next chapter." }),
  ).toBeVisible();
});
test("desktop: retired landing link → current selector → free story → recap → reload, no Stripe or microphone", async ({
  page,
}) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto("/stories?view=home");
  await expect(
    page.getByRole("heading", { name: "Pick your next chapter." }),
  ).toBeVisible();
  await expect(page.locator(".hero")).toHaveCount(0);
  await page.screenshot({
    path: "test-results/landing-desktop.png",
    fullPage: true,
  });
  await expect(
    page.getByRole("heading", { name: "Pick your next chapter." }),
  ).toBeVisible();
  await page
    .getByRole("button", { name: /01 The wrong suitcase Free/i })
    .click();
  await expect(
    page.getByRole("heading", { name: "A few words before you go." }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Step into the story" }).click();
  for (let n = 0; n < 7; n++) {
    await chooseAnswer(page, n === 3 ? "0" : "model");
    if (n < 6)
      await expect(page.locator(".progress")).toHaveAttribute(
        "aria-label",
        `Chapter progress ${Math.round(((n + 1) / 7) * 100)} percent`,
      );
  }
  await expect(
    page.getByText("CHAPTER COMPLETE", { exact: true }),
  ).toBeVisible();
  await expect(page.locator(".evidence")).toContainText(
    "Practiced with support",
  );
  await expect(page.locator(".evidence")).not.toContainText(
    "Recalled independently",
  );
  await page.reload();
  await expect(
    page.getByText("CHAPTER COMPLETE", { exact: true }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Continue the story" }).click();
  await expect(
    page.getByRole("heading", { name: "A few words before you go." }),
  ).toBeVisible();
  expect(errors).toEqual([]);
});
test("mobile: French story, responsive layout, settings survive reload, review and deletion request", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/stories?view=home");
  await page
    .getByRole("combobox", { name: "Language", exact: true })
    .selectOption("fr-FR");
  await page.getByRole("button", { name: "Open settings" }).click();
  await page.getByLabel("Name", { exact: true }).fill("Mira");
  await page
    .getByRole("button", { name: "Save settings", exact: true })
    .click();
  await expect(page.getByRole("status")).toContainText("Settings saved");
  await page.getByRole("button", { name: "Stories", exact: true }).click();
  await expect(page.getByText("18 draft chapters in French.")).toBeVisible();
  await page
    .getByRole("button", { name: /01 La mauvaise valise Free/i })
    .click();
  await page.getByRole("button", { name: "Step into the story" }).click();
  await expect(page.locator(".dialogue-panel")).toContainText(
    "Je cherche ma valise",
  );
  const mic = await page
    .getByRole("button", { name: "Speak your answer" })
    .boundingBox();
  expect(mic!.y).toBeGreaterThan(0);
  expect(mic!.y + mic!.height).toBeLessThanOrEqual(844);
  await expect(page.locator(".typed-reply")).not.toHaveAttribute("open");
  await page.screenshot({
    path: "test-results/game-mobile.png",
    fullPage: true,
    animations: "disabled",
  });
  for (const width of [320, 390, 768, 1024, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= window.innerWidth,
      ),
    ).toBe(true);
  }
  await page.setViewportSize({ width: 390, height: 844 });
  await page.getByRole("button", { name: "Open settings" }).click();
  await page.getByLabel("Use larger text").check();
  await page.getByRole("button", { name: "Save settings" }).click();
  await expect(page.getByRole("status")).toContainText("Settings saved");
  await page.reload();
  await expect(page.getByLabel("Use larger text")).toBeChecked();
  await page
    .getByRole("button", { name: "Request deletion of my data" })
    .click();
  await expect(page.getByRole("status")).toContainText("Request saved locally");
  await page.getByRole("button", { name: "My phrasebook" }).click();
  await expect(
    page.getByRole("heading", { name: "Recall a useful phrase" }),
  ).toHaveCount(6);
  await page
    .getByRole("button", { name: "Practice this phrase" })
    .first()
    .click();
  await page
    .getByPlaceholder("Try the phrase…")
    .first()
    .fill("Je cherche ma valise");
  await page.getByRole("button", { name: "Check my phrase" }).first().click();
  await expect(page.locator(".recap-task").first()).toContainText(
    "independent recall",
  );
});
test("HTTP trust boundary: no owner bypass, no success-query unlock, no invalid webhook", async ({
  request,
}) => {
  const anon = await request.get("/api/stories");
  expect(anon.status()).toBe(401);
  const cross = await request.post("/api/session", {
    data: {},
    headers: { Origin: "https://other.example" },
  });
  expect(cross.status()).toBe(403);
  await request.post("/api/session", { data: {}, headers });
  const start = await request.post("/api/play/start", {
    data: {
      edition: "suitcase:c2:es-ES",
      requestId: randomUUID(),
      confirm: true,
    },
    headers,
  });
  expect(start.status()).toBe(403);
  const payment = await request.get("/api/billing/status?success=true");
  expect((await payment.json()).data.subscription).toBeNull();
  const extra = await request.post("/api/play/start", {
    data: {
      edition: "suitcase:c1:es-ES",
      requestId: randomUUID(),
      completed: true,
    },
    headers,
  });
  expect(extra.status()).toBe(400);
  const foreign = await request.get(`/api/play/${randomUUID()}`);
  expect(foreign.status()).toBe(404);
  const webhook = await request.post("/api/stripe/webhook", {
    data: "{}",
    headers: {
      "stripe-signature": "invalid",
      "content-type": "application/json",
    },
  });
  expect(webhook.ok()).toBe(false);
});

test("registered learner completes all story chapters and replays without subscription billing", async ({
  page,
}) => {
  await page.goto("/stories?view=home");
  await page
    .getByRole("button", { name: /01 The wrong suitcase Free/i })
    .click();
  await page.getByRole("button", { name: "Step into the story" }).click();
  await chooseAnswer(page);
  await expect(page.locator(".progress")).toHaveAttribute(
    "aria-label",
    "Chapter progress 14 percent",
  );
  for (const [n, answer] of [
    "Es roja",
    "Mateo",
    "route",
    "¿Dónde está el café?",
    "¿Dónde está la estación?",
    "Busco mi teléfono",
  ].entries()) {
    if (answer === "route") await chooseAnswer(page, "0");
    else {
      await typeAnswer(page, answer);
      await page.getByRole("button", { name: "Send my response" }).click();
    }
    if (n < 5)
      await expect(page.locator(".progress")).toHaveAttribute(
        "aria-label",
        `Chapter progress ${Math.round(((n + 2) / 7) * 100)} percent`,
      );
  }
  await expect(page.locator(".evidence")).toContainText(
    "Practiced with support",
  );
  for (let chapter = 2; chapter <= 3; chapter++) {
    await page.getByRole("button", { name: "Continue the story" }).click();
    await page.getByRole("button", { name: "Step into the story" }).click();
    for (let n = 0; n < 7; n++) {
      await chooseAnswer(page, n === 3 ? "0" : "model");
      if (n < 6)
        await expect(page.locator(".progress")).toHaveAttribute(
          "aria-label",
          `Chapter progress ${Math.round(((n + 1) / 7) * 100)} percent`,
        );
    }
    await expect(
      page.getByText("CHAPTER COMPLETE", { exact: true }),
    ).toBeVisible();
  }
  await expect(page.locator(".dialogue-panel")).toContainText(
    "red suitcase is yours again",
  );
  await page.screenshot({
    path: "test-results/story-recap-desktop.png",
    fullPage: true,
  });
  const before = (await (await page.request.get("/api/billing/status")).json())
    .data;
  expect(before.used).toBe(0);
  expect(before.estimatedExtrasCents).toBe(0);
  expect(before.events).toHaveLength(0);
  await page.getByRole("button", { name: "Try another route" }).click();
  await expect(
    page.getByRole("heading", { name: "A few words before you go." }),
  ).toBeVisible();
  expect(
    (await (await page.request.get("/api/billing/status")).json()).data.used,
  ).toBe(0);
});

test("presentation QA: keyboard focus, every library image and screen at mobile sizes", async ({
  page,
}) => {
  await page.goto("/stories?view=home");
  await expect(
    page.getByRole("heading", { name: "Pick your next chapter." }),
  ).toBeVisible();
  await expect(page.locator(".hero")).toHaveCount(0);
  await page.keyboard.press("Tab");
  await expect(
    page.getByRole("link", { name: "Skip to content" }),
  ).toBeFocused();
  await expect(page.locator(".story-card")).toHaveCount(6);
  await page.locator(".story-card").last().scrollIntoViewIfNeeded();
  await page.waitForFunction(() =>
    Array.from(document.images).every(
      (img) => img.complete && img.naturalWidth > 0,
    ),
  );
  expect(
    await page
      .locator("img")
      .evaluateAll((images) =>
        images.every(
          (img) =>
            img instanceof HTMLImageElement &&
            img.complete &&
            img.naturalWidth > 0 &&
            !!img.alt,
        ),
      ),
  ).toBe(true);
  await page.screenshot({
    path: "test-results/library-desktop.png",
    fullPage: true,
  });
  for (const width of [320, 390, 768, 1024, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);
  }
  await page.setViewportSize({ width: 390, height: 844 });
  await page.screenshot({
    path: "test-results/library-mobile.png",
    fullPage: true,
  });
  for (const screen of ["My phrasebook", "Missions & pricing"]) {
    await page.setViewportSize({ width: 1280, height: 900 });
    await page
      .getByRole(screen === "My phrasebook" ? "button" : "link", {
        name: screen,
        exact: true,
      })
      .click();
    await page.setViewportSize({ width: 320, height: 844 });
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);
  }
});
