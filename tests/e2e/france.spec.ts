import { nextFranceMoment } from "./france-support";
import { openFranceStory } from "./france-support";
import { finishFirstWords } from "./france-support";
import { test, expect, type Page } from "./fixtures";
import { franceSteps } from "../../content/france";
import { franceRecordingPack } from "../../content/speech";
import { project } from "../../lib/france-world";

async function begin(page: Page) {
  await page.goto("/france");
  await expect(
    page.getByRole("button", { name: "Start Level 1" }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Mute narration" }).click();
  await page.getByRole("button", { name: "Start Level 1" }).click();
  await finishFirstWords(page);
  await page.getByRole("button", { name: "Meet Lucie", exact: true }).click();
  await expect(page.getByTestId("france-conversation")).toBeVisible();
}
async function advance(page: Page) {
  await page.locator('.fr-replies [data-choice-id="model"]').click();
  await page
    .getByRole("button", { name: "Continue with chosen reply", exact: true })
    .click();
}
async function next(page: Page) {
  await nextFranceMoment(page);
}

test("France: keyboard walking, blocked terrain and all four discoveries work without advancing a lesson", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.goto("/france");
  await page.getByRole("button", { name: "Mute narration" }).click();
  await page
    .getByRole("button", { name: "Start Level 1", exact: true })
    .click();
  await finishFirstWords(page);
  await expect(page.getByTestId("france-pilot")).toHaveAttribute(
    "data-step",
    "0",
  );
  const player = page.getByTestId("world-player");
  await expect(player).toHaveAttribute("data-x", "11");
  await page.keyboard.press("ArrowRight");
  await expect(player).toHaveAttribute("data-x", "12");
  await expect(player).toHaveAttribute("data-y", "8");
  async function clickTile(x: number, y: number) {
    const point = await page.locator("svg.fr-world").evaluate(
      (element, p) => {
        const matrix = (element as SVGSVGElement).getScreenCTM()!;
        const screen = new DOMPoint(p.x, p.y).matrixTransform(matrix);
        return { x: screen.x, y: screen.y };
      },
      project(x, y),
    );
    await page.mouse.click(point.x, point.y);
  }
  await clickTile(3, 4);
  await expect(page.locator(".fr-explore-notice")).toContainText(
    "Choose a path",
  );
  await expect(player).toHaveAttribute("data-x", "12");
  await expect(player).toHaveAttribute("data-y", "8");
  await clickTile(7, 12);
  await expect(player).toHaveAttribute("data-x", "12");
  await expect(player).toHaveAttribute("data-y", "8");
  await clickTile(14, 14);
  await expect(player).toHaveAttribute("data-x", "14");
  await expect(player).toHaveAttribute("data-y", "14");
  for (const name of [
    "A handwritten invitation",
    "The neighbourhood sign",
    "Today’s little menu",
    "One extra chair",
  ]) {
    await page.getByRole("button", { name: `Inspect ${name}` }).focus();
    await page.keyboard.press("Enter");
    await expect(page.getByRole("dialog")).toBeVisible();
    await expect(page.getByRole("dialog")).toContainText(
      "Saved in your journal",
    );
    await page.getByRole("button", { name: "Close journal or help" }).click();
  }
  await page.reload();
  await expect(page.getByTestId("france-pilot")).toHaveAttribute(
    "data-step",
    "0",
  );
  await page.getByRole("button", { name: "My journal 3", exact: true }).click();
  await expect(page.locator(".fr-journal-discovery")).toHaveCount(4);
  await page.keyboard.press("Escape");
  await page.getByRole("button", { name: "Go to Arrivals" }).click();
  await expect(page.getByTestId("france-conversation")).toBeVisible();
});

test("France: complete connected story, hints, discoveries, saved progress, journal and replay", async ({
  page,
}) => {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.goto("/");
  await openFranceStory(page);
  await expect(page).toHaveURL(/\/france$/);
  await page.getByRole("button", { name: "I’m settling in" }).click();
  await page.getByRole("button", { name: "Mute narration" }).click();
  await page.getByRole("button", { name: "Start Level 1" }).click();
  await finishFirstWords(page);
  const saved = (await (await page.request.get("/api/france")).json()).data;
  expect(saved.goal).toBe("live");
  await page.screenshot({ path: "test-results/france-world-desktop.png" });
  await page
    .getByRole("button", { name: "Inspect A handwritten invitation" })
    .focus();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("dialog")).toBeVisible();
  await expect(page.getByRole("dialog")).toContainText(
    "A place is waiting for you",
  );
  await page.getByRole("button", { name: "Close journal or help" }).click();
  await page.getByRole("button", { name: "Go to Arrivals" }).click();
  await expect(page.getByTestId("france-conversation")).toBeVisible();
  await page.getByRole("button", { name: "Give me a hint" }).click();
  await expect(page.getByRole("note")).toContainText("Bonjour = hello");
  await page.locator('.fr-replies [data-choice-id="foil-1"]').click();
  await page
    .getByRole("button", { name: "Continue with chosen reply", exact: true })
    .click();
  await expect(page.getByTestId("france-pilot")).toHaveAttribute(
    "data-step",
    "0",
  );
  await expect(page.locator(".fr-retry-notice")).toContainText("shorter reply");
  for (let i = 0; i < franceSteps.length; i++) {
    if (i === 2) {
      await page.reload();
      await page.getByRole("button", { name: "Meet Noé", exact: true }).click();
      await expect(page.getByTestId("france-conversation")).toBeVisible();
      expect(
        (await (await page.request.get("/api/france")).json()).data.id,
      ).toBe(saved.id);
    }
    if (i === 6) {
      await expect(page.locator(".fr-replies")).toHaveCount(0);
      await page.getByRole("button", { name: "Show reply ideas" }).click();
    }
    await advance(page);
    await expect(page.getByTestId("france-pilot")).toHaveAttribute(
      "data-step",
      String(i + 1),
    );
    await next(page);
    if (i < 6)
      await expect(page.getByTestId("france-conversation")).toBeVisible();
  }
  await expect(page.locator(".fr-ending")).toContainText("The Lantern");
  await page.getByRole("button", { name: "Revisit my phrases" }).click();
  await expect(page.locator(".fr-journal-items article")).toHaveCount(10);
  await expect(page.getByRole("dialog")).toContainText(
    "The beginning of feeling at home",
  );
  await page.getByRole("button", { name: "Close journal or help" }).click();
  await page.reload();
  await expect(page.locator(".fr-ending")).toBeVisible();
  await page.getByRole("link", { name: "Explore Missions & pricing" }).click();
  await expect(page).toHaveURL(/\/pricing\?locale=fr-FR$/);
  await expect(
    page.getByRole("heading", { name: "Pick a plan. Keep it forever." }),
  ).toBeVisible();
  await page.goBack();
  await expect(page.locator(".fr-ending")).toBeVisible();
  const completed = (await (await page.request.get("/api/france")).json()).data;
  expect(completed.evidence).toContainEqual({
    outcome: "recognition",
    count: 10,
  });
  expect(completed.discoveries).toEqual(["postcard"]);
  await page.getByRole("button", { name: "Play this evening again" }).click();
  await expect(page.getByTestId("france-pilot")).toHaveAttribute(
    "data-step",
    "0",
  );
  const replay = (await (await page.request.get("/api/france")).json()).data;
  expect(replay.id).not.toBe(saved.id);
  const stale = await page.request.post("/api/france/action", {
    headers: { Origin: "http://127.0.0.1:41793" },
    data: {
      requestId: crypto.randomUUID(),
      runId: saved.id,
      expectedVersion: 0,
      kind: "speech",
      text: "Bonjour",
    },
  });
  expect(stale.status()).toBe(409);
  expect(errors).toEqual([]);
});

test("France: dropped successful response retries once and a second tab resumes confirmed progress", async ({
  page,
  context,
}) => {
  await begin(page);
  let lost = false;
  const bodies: unknown[] = [];
  await page.route("**/api/france/action", async (route) => {
    bodies.push(route.request().postDataJSON());
    if (!lost) {
      lost = true;
      await route.fetch();
      await route.abort("failed");
    } else await route.continue();
  });
  await advance(page);
  await expect(page.locator(".fr-error")).toContainText(
    "Your place in the story is safe",
  );
  await page.getByRole("button", { name: "Retry saved action" }).click();
  await expect(page.getByTestId("france-pilot")).toHaveAttribute(
    "data-step",
    "1",
  );
  expect(bodies[0]).toEqual(bodies[1]);
  const tab = await context.newPage();
  await tab.goto("/france");
  await expect(tab.getByTestId("france-pilot")).toHaveAttribute(
    "data-step",
    "1",
  );
  const state = (await (await tab.request.get("/api/france")).json()).data;
  expect(state.evidence).toContainEqual({ outcome: "recognition", count: 4 });
  await tab.close();
});

test("France: real recorded narration, captions and speaker movement stay together", async ({
  page,
}) => {
  test.setTimeout(70000);
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/france");
  await page.getByRole("button", { name: "Start Level 1" }).click();
  await expect(page.getByTestId("first-words")).toBeVisible();
  await page.screenshot({
    path: "test-results/france-first-word-sound.png",
    fullPage: true,
  });
  await finishFirstWords(page);
  await expect(page.locator(".fr-narrator-caption")).toBeVisible({
    timeout: 15000,
  });
  await page.getByRole("button", { name: "Meet Lucie", exact: true }).click();
  await expect(page.getByTestId("france-conversation")).toBeVisible();
  const recording = page.waitForResponse(
    (r) =>
      r.url().includes(`/audio/${franceRecordingPack}/`) &&
      r.url().endsWith(".wav"),
  );
  await page.getByRole("button", { name: "Listen to the character" }).click();
  expect((await recording).ok()).toBe(true);
  await expect(page.getByTestId("character-bubble")).toHaveAttribute(
    "data-speaking",
    "true",
    { timeout: 15000 },
  );
  await expect(page.locator('[data-character="lucie"] .fr-person')).toHaveClass(
    /is-speaking/,
  );
  await expect(page.getByTestId("character-bubble")).toContainText("Bonjour");
  await expect(page.getByTestId("character-bubble")).toHaveAttribute(
    "data-speaking",
    "false",
    { timeout: 20000 },
  );
  await page.locator('.fr-replies [data-choice-id="model"]').click();
  await expect(page.locator(".fr-your-bubble")).toContainText("Bonjour", {
    timeout: 10000,
  });
  await expect(page.getByTestId("character-bubble")).toHaveCount(0);
  await page.getByRole("button", { name: "Pause world motion" }).click();
  await expect(page.locator(".fr-world")).toHaveClass(/fr-motion-paused/);
  await page.screenshot({
    path: "test-results/france-conversation-desktop.png",
  });
});

test("France: desktop microphone stays visible while reply choices scroll", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 720 });
  await begin(page);
  const microphone = page.getByRole("button", {
    name: "Speak your answer",
    exact: true,
  });
  await expect(microphone).toBeInViewport({ ratio: 1 });
  await page.locator('.fr-replies [data-choice-id="foil-2"]').click();
  await expect(microphone).toBeInViewport({ ratio: 1 });
  await page.locator('.fr-replies [data-choice-id="model"]').click();
  await expect(microphone).toBeInViewport({ ratio: 1 });
  await page
    .getByRole("button", { name: "Speak your answer", exact: true })
    .click();
  await expect(
    page.getByRole("button", { name: "Allow voice practice" }),
  ).toBeInViewport({ ratio: 1 });
  await page.getByRole("button", { name: "Use reply choices instead" }).click();
  await expect(microphone).toBeInViewport({ ratio: 1 });
  await page.screenshot({ path: "test-results/france-voice-dock-desktop.png" });
});

for (const width of [1440, 1024, 768, 390, 320])
  test(`France: ${width}px controls, movement, English help and written access`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 900 });
    await page.emulateMedia({ reducedMotion: "reduce" });
    await begin(page);
    await page.getByRole("button", { name: "Hide English" }).click();
    await expect(page.locator(".fr-dialogue-line .fr-english")).toHaveCount(0);
    await page.getByRole("button", { name: "Show English" }).click();
    await expect(page.locator(".fr-dialogue-line .fr-english")).toContainText(
      "Welcome to France",
    );
    await page.getByRole("button", { name: "Give me a hint" }).click();
    await expect(page.getByRole("note")).toBeVisible();
    await page.locator(".fr-typed-reply summary").click();
    await page.getByLabel("Your French reply", { exact: true }).fill("Bonjour");
    await page.getByRole("button", { name: "Send written reply" }).click();
    await expect(page.getByTestId("france-pilot")).toHaveAttribute(
      "data-step",
      "1",
    );
    await next(page);
    await expect(page.getByTestId("france-conversation")).toBeVisible();
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth + 1,
      ),
    ).toBe(true);
    if (width === 390)
      await page.screenshot({
        path: "test-results/france-mobile.png",
        fullPage: true,
      });
    await page.getByRole("button", { name: "Movement help" }).click();
    await expect(page.getByRole("dialog")).toContainText("real boundaries");
    await page.keyboard.press("Escape");
    await expect(page.getByRole("dialog")).not.toBeVisible();
  });
