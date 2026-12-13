import { test, expect } from "./fixtures";
import { randomUUID } from "node:crypto";
import { missions } from "../../lib/goals";
const headers = { Origin: "http://127.0.0.1:41793" };
test.use({ profileLocale: "fr-FR" });
async function complete(page: import("@playwright/test").Page, pack: string) {
  for (const m of missions.filter((x) => x.pack === pack)) {
    const r = await page.request.post(`/api/goals/${m.id}/action`, {
      headers,
      data: {
        requestId: randomUUID(),
        kind: m.choices ? "choice" : m.skill === "Writing" ? "text" : "speech",
        ...(m.choices
          ? { choice: m.correct }
          : { text: m.id === "exam-writing" ? "Je m’appelle Test" : m.model }),
      },
    });
    expect(r.ok(), await r.text()).toBe(true);
    expect((await r.json()).data.matched).toBe(true);
  }
}
test("new personal journey begins with a free hello, rejects random input and accepts beginner speech text", async ({
  page,
}) => {
  await page.goto("/journey");
  await page
    .getByRole("button", { name: "Start / resume my next mission" })
    .click();
  await page
    .getByLabel("Your response", { exact: true })
    .fill("purple flying elephants");
  await page.getByRole("button", { name: "Submit practice · free" }).click();
  await expect(
    page.getByRole("status").filter({ hasText: "Not quite yet" }),
  ).toBeVisible();
  const r = await page.request.post("/api/goals/travel-hello/action", {
    headers,
    data: { requestId: randomUUID(), kind: "speech", text: "bon jour" },
  });
  expect((await r.json()).data.matched).toBe(true);
  await page.reload();
  await expect(page.getByText("1 / 6", { exact: true })).toBeVisible();
  expect(
    (await (await page.request.get("/api/credits")).json()).data.remaining,
  ).toBe(10);
});
test("free travel pilot enforces sequence and completed progress survives reload", async ({
  page,
}) => {
  const denied = await page.request.get("/api/goals/travel-arrival");
  expect(denied.status()).toBe(409);

  await complete(page, "france-travel-v1");
  await page.goto("/journey");
  await expect(page.getByText("6 / 6", { exact: true })).toBeVisible();
  await page.reload();
  await expect(page.getByText("6 / 6", { exact: true })).toBeVisible();
});
test("DELF starter has all four skills and gives a practice record, never an official certificate", async ({
  page,
}) => {
  await complete(page, "delf-a1-v1");
  await page.goto("/journey");
  await page
    .getByRole("button", { name: "DELF A1 starter prep", exact: true })
    .click();
  await expect(page.getByText("8 / 8", { exact: true })).toBeVisible();
  await expect(
    page.getByRole("heading", { name: "A1 starter practice completed" }),
  ).toBeVisible();
  await expect(page.getByText(/not an official certificate/)).toBeVisible();
  await page.getByText("About DELF A1 practice", { exact: true }).click();
  await expect(
    page.getByRole("link", {
      name: "Official DELF A1 format and sample materials ↗",
    }),
  ).toHaveAttribute("href", /france-education-international/);
});
test("driver goal leads to passenger practice rather than a generic café lesson", async ({
  page,
}) => {
  await page.request.post("/api/goals", {
    headers,
    data: { goal: "driver", locale: "de-DE", level: "basics" },
  });
  await page.goto("/journey");
  await expect(
    page.getByRole("heading", { name: "Speak with passengers", exact: true }),
  ).toBeVisible();
  await page.getByRole("link", { name: "Try my situation →" }).click();
  await expect(page.getByLabel("What’s happening?")).toHaveValue("driver");
  await expect(page.getByLabel("Conversation language")).toHaveValue("de-DE");
});
test("a French travel conversation begins with the airport use case", async ({
  page,
}) => {
  await page.goto("/conversations?topic=airport");
  await page
    .getByRole("button", { name: "Meet Noé · free introduction" })
    .click();
  await expect(
    page.getByText("Bonjour. Quel est le motif de votre visite ?", {
      exact: true,
    }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Help me answer · free" }).click();
  await expect(
    page.getByText("Je viens pour les vacances. · I am here on holiday.", {
      exact: true,
    }),
  ).toBeVisible();
});
for (const width of [390, 320])
  test(`personal journey and mission controls fit ${width}px`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 850 });
    await page.goto("/journey");
    await page
      .getByRole("button", { name: "Start / resume my next mission" })
      .click();
    await expect(
      page.getByLabel("Your response", { exact: true }),
    ).toBeVisible();
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);
  });
test("pricing is deferred without preventing the learning pilot", async ({
  page,
}) => {
  await page.goto("/stories?view=billing");
  await expect(
    page.getByRole("heading", { name: "One goal. One Mission. One payment." }),
  ).toBeVisible();
  await expect(page.getByRole("button", { name: /Buy.*credits/ })).toHaveCount(
    0,
  );
  await expect(
    page.getByRole("link", { name: "Explore Missions & pricing →" }),
  ).toBeVisible();
});

test("narrator subtitles and the speaking character stay in sync", async ({
  page,
}) => {
  await page.route("**/audio/manifest.json", (r) =>
    r.fulfill({ status: 404, body: "" }),
  );
  await page.addInitScript(() => {
    class Utterance {
      text: string;
      lang = "";
      voice: unknown;
      rate = 1;
      pitch = 1;
      volume = 1;
      onstart: (() => void) | null = null;
      onend: (() => void) | null = null;
      onerror: unknown;
      constructor(text: string) {
        this.text = text;
      }
    }
    let active: Utterance | null = null;
    Object.defineProperty(window, "SpeechSynthesisUtterance", {
      value: Utterance,
      configurable: true,
    });
    Object.defineProperty(window, "speechSynthesis", {
      value: {
        getVoices: () => [
          {
            name: "French fixture",
            lang: "fr-FR",
            voiceURI: "qa-fr",
            localService: true,
            default: false,
          },
          {
            name: "English fixture",
            lang: "en-US",
            voiceURI: "qa-en",
            localService: true,
            default: false,
          },
        ],
        addEventListener: () => {},
        removeEventListener: () => {},
        cancel: () => {
          active?.onend?.();
          active = null;
        },
        speak: (u: Utterance) => {
          active = u;
          setTimeout(() => u.onstart?.(), 0);
        },
      },
      configurable: true,
    });
  });
  await page.goto("/journey");
  await page
    .getByRole("button", { name: "Start / resume my next mission" })
    .click();
  await page
    .getByRole("button", { name: "Listen to the story setup · free" })
    .click();
  await expect(page.locator(".goal-dialogue small").first()).toHaveText(
    "NARRATOR · ENGLISH",
  );
  await expect(page.locator(".goal-dialogue>strong")).toContainText(
    "You have just landed",
  );
  await expect(page.locator(".goal-character .is-speaking")).toHaveCount(0);
  await page
    .getByRole("button", { name: "Listen to the model · free" })
    .click();
  await expect(page.locator(".goal-dialogue>strong")).toHaveText("Bonjour");
  await expect(page.locator(".goal-character .is-speaking")).toHaveCount(1);
});

test("play every France travel mission and every DELF starter task through the UI", async ({
  page,
}) => {
  await page.goto("/journey");
  for (const pack of ["france-travel-v1", "delf-a1-v1"]) {
    if (pack === "delf-a1-v1")
      await page
        .getByRole("button", { name: "DELF A1 starter prep", exact: true })
        .click();
    await page
      .getByRole("button", { name: "Start / resume my next mission" })
      .click();
    const sequence = missions.filter((m) => m.pack === pack);
    for (let i = 0; i < sequence.length; i++) {
      const m = sequence[i];
      await expect(
        page.getByRole("heading", { name: m.title, exact: true }),
      ).toBeVisible();
      if (m.audio)
        await page
          .getByRole("button", {
            name: "Hint / model / transcript · free",
            exact: true,
          })
          .click();
      if (m.choices)
        await page
          .getByRole("button", { name: m.choices[m.correct!], exact: true })
          .click();
      else {
        await page
          .getByLabel("Your response", { exact: true })
          .fill(m.id === "exam-writing" ? "Je m’appelle Test" : m.model);
        await page
          .getByRole("button", { name: "Submit practice · free", exact: true })
          .click();
      }
      await expect(
        page.getByRole("status").filter({ hasText: "Practice saved." }),
      ).toBeVisible();
      if (i < sequence.length - 1)
        await page
          .getByRole("button", { name: "Next mission →", exact: true })
          .click();
    }
    await expect(
      page.getByText(`${sequence.length} / ${sequence.length}`, {
        exact: true,
      }),
    ).toBeVisible();
  }
  await expect(
    page.getByRole("heading", { name: "A1 starter practice completed" }),
  ).toBeVisible();
  expect(
    (await (await page.request.get("/api/credits")).json()).data.remaining,
  ).toBe(10);
});
