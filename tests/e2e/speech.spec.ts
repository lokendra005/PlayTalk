import { chooseAnswer, typeAnswer } from "./support";
import { test, expect, type Page } from "./fixtures";
import type { VoiceInfo } from "../../lib/speech";
import { existsSync } from "node:fs";
type Playback = { text: string; lang: string; rate: number; voice: string };
type QA = {
  setVoices: (voices: VoiceInfo[]) => void;
  plays: Playback[];
  aborts: number;
  throwStart: boolean;
  deferStart: boolean;
  holdStop: boolean;
  throwStop: boolean;
  startMic: () => void;
  endMic: () => void;
  lateEnd: () => void;
  recorders: {
    lang: string;
    interimResults: boolean;
    maxAlternatives: number;
    onresult: unknown;
    onend: unknown;
  }[];
  emit: (text: string, final?: boolean) => void;
  error: (code: string) => void;
  finish: () => void;
  boundary: (index: number) => void;
};
const voices: VoiceInfo[] = [
  {
    name: "Daniel",
    lang: "en-GB",
    voiceURI: "daniel",
    localService: true,
    default: false,
  },
  {
    name: "Anna",
    lang: "de-DE",
    voiceURI: "anna",
    localService: true,
    default: false,
  },
  {
    name: "Kyoko",
    lang: "ja-JP",
    voiceURI: "kyoko",
    localService: true,
    default: false,
  },
  {
    name: "Eddy (Spanish)",
    lang: "es-ES",
    voiceURI: "eddy-es",
    localService: true,
    default: true,
  },
  {
    name: "Mónica",
    lang: "es-ES",
    voiceURI: "monica",
    localService: true,
    default: false,
  },
  {
    name: "Google español",
    lang: "es-ES",
    voiceURI: "google-es",
    localService: false,
    default: false,
  },
  {
    name: "Eddy (French)",
    lang: "fr-FR",
    voiceURI: "eddy-fr",
    localService: true,
    default: false,
  },
  {
    name: "Jacques",
    lang: "fr-FR",
    voiceURI: "Jacques",
    localService: true,
    default: false,
  },
  {
    name: "Thomas",
    lang: "fr-FR",
    voiceURI: "thomas",
    localService: true,
    default: false,
  },
];
async function fakeSpeech(page: Page, recorded = false) {
  await page.route("**/api/speech/status", (r) =>
    r.fulfill({
      json: {
        ok: true,
        data: { available: false, provider: "Local Whisper" },
      },
    }),
  );
  if (!recorded)
    await page.route("**/audio/manifest.json", (route) =>
      route.fulfill({ status: 404, body: "" }),
    );
  await page.addInitScript(() => {
    let loaded: {
      name: string;
      lang: string;
      voiceURI: string;
      localService: boolean;
      default: boolean;
    }[] = [];
    class Utterance {
      text: string;
      lang = "";
      rate = 1;
      voice: { voiceURI: string } | null = null;
      onstart: (() => void) | null = null;
      onend: (() => void) | null = null;
      onerror: ((e: { error: string }) => void) | null = null;
      onboundary: ((e: { charIndex: number }) => void) | null = null;
      constructor(text: string) {
        this.text = text;
      }
    }
    let pending: Utterance | null = null;
    let canceled: Utterance | null = null;
    const synth = Object.assign(new EventTarget(), {
      getVoices: () => loaded,
      speak: (u: Utterance) => {
        pending = u;
        qa.plays.push({
          text: u.text,
          lang: u.lang,
          rate: u.rate,
          voice: u.voice?.voiceURI || "",
        });
        u.onstart?.();
      },
      cancel: () => {
        const u = pending;
        canceled = u;
        pending = null;
        u?.onerror?.({ error: "canceled" });
      },
    });
    class Recorder {
      lang = "";
      continuous = false;
      interimResults = false;
      maxAlternatives = 1;
      onresult:
        | ((e: {
            results: {
              isFinal: boolean;
              length: number;
              0: { transcript: string; confidence: number };
            }[];
          }) => void)
        | null = null;
      onerror: ((e: { error: string }) => void) | null = null;
      onstart: (() => void) | null = null;
      onend: (() => void) | null = null;
      constructor() {
        qa.recorders.push(this);
      }
      start() {
        if (qa.throwStart) throw new Error("permission");
        if (!qa.deferStart) this.onstart?.();
      }
      stop() {
        if (qa.throwStop) throw new Error("already stopped");
        if (!qa.holdStop) this.onend?.();
      }
      abort() {
        qa.aborts++;
        this.onend?.();
      }
    }
    const qa = {
      plays: [] as {
        text: string;
        lang: string;
        rate: number;
        voice: string;
      }[],
      aborts: 0,
      recorders: [] as Recorder[],
      throwStart: false,
      deferStart: false,
      holdStop: false,
      throwStop: false,
      startMic: () => qa.recorders.at(-1)?.onstart?.(),
      endMic: () => qa.recorders.at(-1)?.onend?.(),
      lateEnd: () => canceled?.onend?.(),
      finish: () => {
        const u = pending;
        pending = null;
        u?.onend?.();
      },
      boundary: (index: number) => pending?.onboundary?.({ charIndex: index }),
      setVoices: (vs: typeof loaded) => {
        loaded = vs;
        synth.dispatchEvent(new Event("voiceschanged"));
      },
      emit: (text: string, final = false) => {
        qa.recorders.at(-1)?.onresult?.({
          results: [
            {
              isFinal: final,
              length: 1,
              0: { transcript: text, confidence: 0.95 },
            },
          ],
        });
      },
      error: (error: string) => {
        qa.recorders.at(-1)?.onerror?.({ error });
      },
    };
    Object.defineProperty(window, "speechSynthesis", {
      configurable: true,
      value: synth,
    });
    Object.defineProperty(window, "SpeechSynthesisUtterance", {
      configurable: true,
      value: Utterance,
    });
    Object.defineProperty(window, "SpeechRecognition", {
      configurable: true,
      value: Recorder,
    });
    Object.defineProperty(window, "webkitSpeechRecognition", {
      configurable: true,
      value: Recorder,
    });
    Object.defineProperty(window, "__speechQA", {
      value: qa,
      configurable: true,
    });
  });
}
async function loadVoices(page: Page) {
  await page.evaluate(
    (v) => (window as unknown as { __speechQA: QA }).__speechQA.setVoices(v),
    voices,
  );
}
for (const [locale, opening, response] of [
  ["fr-FR", "Je m’appelle…", "Oui, merci."],
  ["es-ES", "Me llamo…", "Sí, gracias."],
  ["de-DE", "Ich heiße…", "Ja, bitte."],
  ["ja-JP", "…です。", "はい、お願いします。"],
])
  test(`${locale}: AI hint audio reads only the learning language and stays free`, async ({
    page,
  }) => {
    await fakeSpeech(page);
    const allowance = {
      limit: 10,
      remaining: 10,
      used: 0,
      held: 0,
      missionIncluded: false,
      resetsAt: 1900000000,
      ownedPacks: [],
      ai: { available: true, provider: "Test model", topics: { cafe: "Café" } },
    };
    await page.route("**/api/conversations/allowance**", (r) =>
      r.fulfill({ json: { ok: true, data: allowance } }),
    );
    await page.route("**/api/conversations/reply", (r) => {
      const body = r.request().postDataJSON();
      return r.fulfill({
        json: {
          ok: true,
          data: {
            id: body.conversationId,
            locale,
            topic: "cafe",
            turns: [
              {
                id: body.requestId,
                text: body.text,
                reply: response,
                english: "Yes, please.",
                hint: `${response} · Yes, please.`,
              },
            ],
            allowance: { ...allowance, remaining: 9, used: 1 },
          },
        },
      });
    });
    await page.goto("/conversations?topic=cafe");
    await loadVoices(page);
    await page
      .getByRole("combobox", { name: "Conversation language", exact: true })
      .selectOption(locale);
    await page
      .getByRole("button", {
        name: "Meet Noé · free introduction",
        exact: true,
      })
      .click();
    await page
      .getByRole("button", { name: "Help me answer · free", exact: true })
      .click();
    await page
      .getByRole("button", { name: "Listen to hint", exact: true })
      .click();
    await expect
      .poll(() =>
        page.evaluate(() =>
          (window as unknown as { __speechQA: QA }).__speechQA.plays.at(-1),
        ),
      )
      .toMatchObject({ text: opening, lang: locale, rate: 0.9 });
    await expect(
      page.getByText("10 replies left today", { exact: true }),
    ).toBeVisible();
    await page.getByRole("button", { name: "Stop audio", exact: true }).click();
    await expect(
      page.getByRole("button", { name: "Stop audio", exact: true }),
    ).toHaveCount(0);
    await page.getByLabel("Your reply", { exact: true }).fill("Hello");
    await page.getByRole("button", { name: "Send reply", exact: true }).click();
    await page
      .getByRole("button", { name: "Help me answer · free", exact: true })
      .click();
    await page
      .getByRole("button", { name: "Listen to hint", exact: true })
      .click();
    await expect
      .poll(() =>
        page.evaluate(() =>
          (window as unknown as { __speechQA: QA }).__speechQA.plays.at(-1),
        ),
      )
      .toMatchObject({ text: response, lang: locale });
    await expect(
      page.getByText("9 replies left today", { exact: true }),
    ).toBeVisible();
  });
async function begin(page: Page, french = false) {
  await page.goto("/stories");
  if (french)
    await page
      .getByRole("combobox", { name: "Language", exact: true })
      .selectOption("fr-FR");
  await page
    .getByRole("button", {
      name: french
        ? /01 La mauvaise valise Free/
        : /01 The wrong suitcase Free/,
    })
    .click();
  await expect(
    page.getByRole("button", { name: "Step into the story" }),
  ).toBeVisible();
}
async function finishNarration(page: Page) {
  for (let i = 0; i < 20; i++) {
    const plays = await page.evaluate(
      () => (window as unknown as { __speechQA: QA }).__speechQA.plays,
    );
    if (plays.at(-1)?.lang !== "en-GB") return;
    await expect(page.locator(".scene-subtitles p")).toHaveText(
      plays.at(-1)!.text,
    );
    await page.evaluate(() =>
      (window as unknown as { __speechQA: QA }).__speechQA.finish(),
    );
    await expect
      .poll(() =>
        page.evaluate(
          () =>
            (window as unknown as { __speechQA: QA }).__speechQA.plays.length,
        ),
      )
      .toBeGreaterThan(plays.length);
  }
  throw new Error("Narration did not reach character dialogue");
}
test("TTS waits for loaded voices, avoids character voices, previews, remembers selection and changes speed", async ({
  page,
}) => {
  await fakeSpeech(page);
  await begin(page);
  await loadVoices(page);
  await page
    .getByRole("button", { name: "Listen to Busco mi maleta", exact: true })
    .click();
  expect(
    await page.evaluate(() =>
      (window as unknown as { __speechQA: QA }).__speechQA.plays.at(-1),
    ),
  ).toMatchObject({
    text: "Busco mi maleta",
    lang: "es-ES",
    voice: "google-es",
    rate: 1,
  });
  await page.locator(".speech-settings summary").click();
  await page.getByLabel("Pronunciation voice").selectOption("monica");
  await expect(page.getByText("Using Mónica.", { exact: false })).toBeVisible();
  await page.getByRole("button", { name: "Preview voice" }).click();
  expect(
    await page.evaluate(
      () =>
        (window as unknown as { __speechQA: QA }).__speechQA.plays.at(-1)
          ?.voice,
    ),
  ).toBe("monica");
  await page.getByLabel("Slower practice playback").check();
  await page.getByRole("button", { name: "Preview voice" }).click();
  expect(
    await page.evaluate(
      () =>
        (window as unknown as { __speechQA: QA }).__speechQA.plays.at(-1)?.rate,
    ),
  ).toBe(0.9);
  await page.getByRole("button", { name: "Stop audio" }).click();
  await expect(page.getByRole("button", { name: "Stop audio" })).toHaveCount(0);
  await page.reload();
  await expect(
    page.getByRole("button", { name: "Step into the story" }),
  ).toBeVisible();
  await loadVoices(page);
  await page.locator(".speech-settings summary").click();
  await expect(page.getByLabel("Pronunciation voice")).toHaveValue("monica");
});

for (const language of [
  {
    locale: "fr-FR",
    voice: "Audrey (Premium)",
    first: "Bonjour.",
    next: "Je cherche ma valise.",
  },
  {
    locale: "de-DE",
    voice: "Anna (Premium)",
    first: "Hallo.",
    next: "Ich suche meinen Koffer.",
  },
  {
    locale: "es-ES",
    voice: "Marisol (Premium)",
    first: "Hola.",
    next: "Busco mi maleta.",
  },
  {
    locale: "ja-JP",
    voice: "Kyoko (Enhanced)",
    first: "こんにちは。",
    next: "私のスーツケースを探しています。",
  },
])
  test(`${language.locale}: actual premium WAV playback drives subtitles and the speaking actor`, async ({
    page,
  }) => {
    test.skip(
      !existsSync("public/audio/manifest.json"),
      "Generate the local voice pack first",
    );
    await fakeSpeech(page, true);
    if (language.locale === "ja-JP")
      await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/stories?view=stories");
    await page
      .getByRole("combobox", { name: "Language", exact: true })
      .selectOption(language.locale);
    await page
      .locator(".story-card")
      .first()
      .locator(".chapter-list button")
      .first()
      .click();
    await page.locator(".speech-settings summary").click();
    await expect(page.locator(".speech-settings")).toContainText(
      `Using recorded ${language.voice}`,
    );
    await page.getByRole("button", { name: "Preview voice" }).click();
    await expect(page.locator(".scene-subtitles p")).toHaveText(language.first);
    await expect(page.locator(".actor-right")).toHaveClass(/talking/);
    await expect(page.locator(".speech-bubble")).toHaveAttribute(
      "data-speaker",
      "right",
    );
    await expect(page.locator(".scene-subtitles p")).toHaveText(language.next, {
      timeout: 12000,
    });
    await page
      .locator(".cinematic-stage")
      .screenshot({ path: `test-results/premium-${language.locale}.png` });
    await expect(page.locator(".cinematic-stage")).toHaveAttribute(
      "data-speaking",
      "none",
      { timeout: 12000 },
    );
    expect(
      await page.evaluate(
        () => (window as unknown as { __speechQA: QA }).__speechQA.plays.length,
      ),
    ).toBe(0);
  });

test("recorded audio failure rechecks late-loaded device voices before falling back", async ({
  page,
}) => {
  test.skip(
    !existsSync("public/audio/manifest.json"),
    "Generate the local voice pack first",
  );
  await fakeSpeech(page, true);
  await begin(page, true);
  await page.locator(".speech-settings summary").click();
  await expect(page.locator(".speech-settings")).toContainText(
    "Using recorded Audrey",
  );
  let held: import("@playwright/test").Route | undefined;
  await page.route("**/audio/*/*.wav", (route) => {
    held = route;
  });
  await page.getByRole("button", { name: "Preview voice" }).click();
  await expect.poll(() => !!held).toBe(true);
  await expect(
    page.getByText("Preparing voice…", { exact: true }),
  ).toBeVisible();
  await loadVoices(page);
  await held!.fulfill({ status: 404, body: "" });
  await expect(page.locator(".play-feedback")).toContainText(
    "Using your device voice",
  );
  expect(
    await page.evaluate(() =>
      (window as unknown as { __speechQA: QA }).__speechQA.plays.at(-1),
    ),
  ).toMatchObject({ lang: "fr-FR", voice: "thomas" });
});

test("Stop cancels a loading recording without queued dialogue or browser fallback", async ({
  page,
}) => {
  test.skip(
    !existsSync("public/audio/manifest.json"),
    "Generate the local voice pack first",
  );
  await fakeSpeech(page, true);
  await begin(page);
  let held: import("@playwright/test").Route | undefined;
  await page.route("**/audio/*/*.wav", (route) => {
    held = route;
  });
  await page.getByRole("button", { name: "Narrate this scene" }).click();
  await expect.poll(() => !!held).toBe(true);
  await page
    .getByRole("button", { name: "Stop narration", exact: true })
    .click();
  await loadVoices(page);
  await held!.fulfill({ status: 404, body: "" }).catch(() => {});
  await page.waitForTimeout(200);
  await expect(page.locator(".actor.talking")).toHaveCount(0);
  await expect(page.getByText("Preparing voice…", { exact: true })).toHaveCount(
    0,
  );
  expect(
    await page.evaluate(
      () => (window as unknown as { __speechQA: QA }).__speechQA.plays.length,
    ),
  ).toBe(0);
});
test("help and English translation remain separate from the model answer", async ({
  page,
}) => {
  await fakeSpeech(page);
  await begin(page);
  await page.getByRole("button", { name: "Step into the story" }).click();
  await chooseAnswer(page);
  await expect(page.locator(".progress")).toHaveAttribute(
    "aria-label",
    "Chapter progress 14 percent",
  );
  await page.getByRole("button", { name: "Get a hint" }).click();
  await expect(page.getByRole("complementary", { name: "Hint" })).toContainText(
    "Es",
  );
  await expect(page.locator(".model")).toHaveCount(0);
  await page.getByRole("button", { name: "Translate to English" }).click();
  await expect(
    page.getByRole("complementary", { name: "English translation" }),
  ).toContainText("It is red.");
  await expect(
    page.getByRole("complementary", { name: "English translation" }),
  ).toContainText("What color is your suitcase?");
  await expect(page.locator(".model")).toHaveCount(0);
  await page.getByRole("button", { name: "Show a model answer" }).click();
  await expect(page.locator(".model")).toContainText("Es roja");
  await page.screenshot({
    path: "test-results/hints-english.png",
    fullPage: true,
  });
});
test("STT hides recognized text, submits only a final voice response, preserves typed work on errors and cancels navigation", async ({
  page,
}) => {
  await fakeSpeech(page);
  page.on("dialog", (d) => d.accept());
  await begin(page);
  await page.getByRole("button", { name: "Step into the story" }).click();
  const url = new URL(page.url()),
    id = url.searchParams.get("play");
  await typeAnswer(page, "Keep my draft");
  await page.getByRole("button", { name: "Speak your answer" }).click();
  expect(
    await page.evaluate(() => {
      const r = (
        window as unknown as { __speechQA: QA }
      ).__speechQA.recorders.at(-1)!;
      return {
        lang: r.lang,
        interim: r.interimResults,
        alternatives: r.maxAlternatives,
      };
    }),
  ).toEqual({ lang: "es-ES", interim: true, alternatives: 3 });
  await page.evaluate(() =>
    (window as unknown as { __speechQA: QA }).__speechQA.emit(
      "Busco mi",
      false,
    ),
  );
  await expect(page.locator(".live-transcript")).not.toContainText("Busco mi");
  await expect(
    page.getByRole("button", { name: "Send my response" }),
  ).toBeDisabled();
  await page.evaluate(() =>
    (window as unknown as { __speechQA: QA }).__speechQA.emit(
      "Busco mi maleta",
      true,
    ),
  );
  await page.getByRole("button", { name: "Stop and send voice" }).click();
  await expect(page.getByLabel(/Your response/)).toHaveValue("");
  expect(
    (await (await page.request.get(`/api/play/${id}`)).json()).data.node,
  ).toBe(1);
  await typeAnswer(page, "My edited draft");
  await page.getByRole("button", { name: "Speak your answer" }).click();
  await page.evaluate(() =>
    (window as unknown as { __speechQA: QA }).__speechQA.error("network"),
  );
  await expect(page.locator(".play-feedback")).toContainText(
    "could not connect",
  );
  await expect(page.getByLabel(/Your response/)).toHaveValue("My edited draft");
  await expect(
    page.getByRole("button", { name: "Speak your answer" }),
  ).toBeVisible();
  await page.evaluate(
    () =>
      ((window as unknown as { __speechQA: QA }).__speechQA.throwStart = true),
  );
  await page.getByRole("button", { name: "Speak your answer" }).click();
  await expect(page.locator(".play-feedback")).toContainText("could not start");
  await page.evaluate(
    () =>
      ((window as unknown as { __speechQA: QA }).__speechQA.throwStart = false),
  );
  await page.getByRole("button", { name: "Speak your answer" }).click();
  await page.getByRole("button", { name: "Stories", exact: true }).click();
  expect(
    await page.evaluate(
      () =>
        (window as unknown as { __speechQA: QA }).__speechQA.recorders.at(-1)
          ?.onresult,
    ),
  ).toBeNull();
});
test("French speech uses the story locale and standard French voice", async ({
  page,
}) => {
  await fakeSpeech(page);
  page.on("dialog", (d) => d.accept());
  await begin(page, true);
  await loadVoices(page);
  await page
    .getByRole("button", {
      name: "Listen to Je cherche ma valise",
      exact: true,
    })
    .click();
  expect(
    await page.evaluate(() =>
      (window as unknown as { __speechQA: QA }).__speechQA.plays.at(-1),
    ),
  ).toMatchObject({ lang: "fr-FR", voice: "thomas" });
  await page.getByRole("button", { name: "Step into the story" }).click();
  await page.getByRole("button", { name: "Speak your answer" }).click();
  expect(
    await page.evaluate(
      () =>
        (window as unknown as { __speechQA: QA }).__speechQA.recorders.at(-1)
          ?.lang,
    ),
  ).toBe("fr-FR");
  await page.evaluate(() =>
    (window as unknown as { __speechQA: QA }).__speechQA.error("not-allowed"),
  );
  await expect(page.locator(".play-feedback")).toContainText("site settings");
});

test("narrator subtitles follow the plot, then character dialogue; poses animate and pause", async ({
  page,
}) => {
  await fakeSpeech(page);
  await begin(page);
  await loadVoices(page);
  await page.getByRole("button", { name: "Narrate this scene" }).click();
  await expect
    .poll(() =>
      page.evaluate(
        () =>
          (window as unknown as { __speechQA: QA }).__speechQA.plays.at(-1)
            ?.lang,
      ),
    )
    .toBe("en-GB");
  await expect(page.locator(".scene-subtitles")).toContainText("NARRATOR");
  await page.evaluate(() =>
    (window as unknown as { __speechQA: QA }).__speechQA.finish(),
  );
  await expect(page.locator(".scene-subtitles")).toContainText("blue notebook");
  const pose = page.locator(".actor-right .fr-person-body");
  const first = await pose.evaluate((el) => getComputedStyle(el).transform);
  await expect
    .poll(() => pose.evaluate((el) => getComputedStyle(el).transform))
    .not.toBe(first);
  await page.getByRole("button", { name: "Pause animation" }).click();
  await expect(pose).toHaveCSS("animation-play-state", "paused");
  const frozen = (await pose.boundingBox())!;
  await page.waitForTimeout(500);
  expect(Math.abs((await pose.boundingBox())!.y - frozen.y)).toBeLessThan(0.1);
  await finishNarration(page);
  await expect
    .poll(() =>
      page.evaluate(
        () =>
          (window as unknown as { __speechQA: QA }).__speechQA.plays.at(-1)
            ?.lang,
      ),
    )
    .toBe("es-ES");
  await expect(page.locator(".scene-subtitles")).toContainText("LUCÍA");
  const scale = await pose.evaluate((el) => {
    const matrix = (el as SVGGraphicsElement).getScreenCTM()!;
    return {
      x: Math.hypot(matrix.a, matrix.b),
      y: Math.hypot(matrix.c, matrix.d),
    };
  });
  expect(Math.abs(scale.x - scale.y)).toBeLessThan(0.001);
  await page
    .getByRole("button", { name: "Stop narration", exact: true })
    .click();
  await expect(page.locator(".scene-subtitles p")).toHaveAttribute(
    "lang",
    "es-ES",
  );
  await page.emulateMedia({ reducedMotion: "reduce" });
  expect(await pose.evaluate((el) => el.getAnimations().length)).toBe(0);
  await page.screenshot({
    path: "test-results/animated-player-desktop.png",
    fullPage: true,
  });
});

test("bilingual cards preview without advancing; stopping a voice response submits it directly", async ({
  page,
}) => {
  await fakeSpeech(page);
  page.on("dialog", (d) => d.accept());
  await begin(page);
  await loadVoices(page);
  await page.getByRole("button", { name: "Step into the story" }).click();
  await expect(page.locator(".response-options button")).toHaveCount(3);
  await page.locator('[data-choice-id="model"]').click();
  await expect(page.locator('[data-choice-id="model"] small')).toContainText(
    "looking for my suitcase",
  );
  await expect(page.locator(".progress")).toHaveAttribute(
    "aria-label",
    "Chapter progress 0 percent",
  );
  await page.getByRole("button", { name: "Speak your answer" }).click();
  await page.evaluate(() =>
    (window as unknown as { __speechQA: QA }).__speechQA.emit(
      "Busco mi maleta",
      true,
    ),
  );
  await page.getByRole("button", { name: "Stop and send voice" }).click();
  await expect(page.locator(".progress")).toHaveAttribute(
    "aria-label",
    "Chapter progress 14 percent",
  );
  await expect(page.locator("[aria-pressed=true][data-choice-id]")).toHaveCount(
    0,
  );
});
test("microphone waits for startup, handles delayed completion and preserves text on timeout or Stop failure", async ({
  page,
}) => {
  await page.clock.install();
  await fakeSpeech(page);
  page.on("dialog", (d) => d.accept());
  await begin(page);
  await page.getByRole("button", { name: "Step into the story" }).click();
  await page.evaluate(() => {
    (window as unknown as { __speechQA: QA }).__speechQA.deferStart = true;
  });
  await typeAnswer(page, "Keep this draft");
  await page.getByRole("button", { name: "Speak your answer" }).click();
  await expect(page.locator(".live-transcript")).toContainText(
    "Connecting to microphone",
  );
  await expect(page.locator(".live-transcript")).not.toContainText(
    "Listening in",
  );
  await expect(
    page.getByRole("button", { name: "Cancel microphone" }),
  ).toBeVisible();
  await page.evaluate(() =>
    (window as unknown as { __speechQA: QA }).__speechQA.startMic(),
  );
  await expect(page.locator(".live-transcript")).toContainText(
    "Listening in Spanish",
  );
  await page.evaluate(() => {
    const q = (window as unknown as { __speechQA: QA }).__speechQA;
    q.holdStop = true;
    q.emit("Busco mi maleta", true);
  });
  await page.getByRole("button", { name: "Stop and send voice" }).click();
  await expect(
    page.getByRole("button", { name: "Sending voice answer…" }),
  ).toBeDisabled();
  await page.evaluate(() =>
    (window as unknown as { __speechQA: QA }).__speechQA.endMic(),
  );
  await expect(page.getByLabel(/Your response/)).toHaveValue("");
  await expect(page.locator(".progress")).toHaveAttribute(
    "aria-label",
    "Chapter progress 14 percent",
  );
  await typeAnswer(page, "Keep this new draft");
  await page.getByRole("button", { name: "Speak your answer" }).click();
  await page.clock.fastForward(30001);
  await expect(page.locator(".play-feedback")).toContainText(
    "microphone did not start",
  );
  await expect(page.getByLabel(/Your response/)).toHaveValue(
    "Keep this new draft",
  );
  await page.evaluate(() => {
    const q = (window as unknown as { __speechQA: QA }).__speechQA;
    q.deferStart = false;
    q.throwStop = true;
  });
  await page.getByRole("button", { name: "Speak your answer" }).click();
  await page.getByRole("button", { name: "Stop and send voice" }).click();
  await expect(
    page.getByRole("button", { name: "Speak your answer" }),
  ).toBeVisible();
  await expect(page.getByLabel(/Your response/)).toHaveValue(
    "Keep this new draft",
  );
});

for (const locale of ["de-DE", "es-ES", "ja-JP", "fr-FR"])
  test(`${locale}: narration without boundary events keeps subtitles and actors aligned; Stop blocks late speech`, async ({
    page,
  }) => {
    await fakeSpeech(page);
    await page.goto("/stories?view=stories");
    await page
      .getByRole("combobox", { name: "Language", exact: true })
      .selectOption(locale);
    await page
      .locator(".story-card")
      .first()
      .locator(".chapter-list button")
      .first()
      .click();
    await loadVoices(page);
    await page.getByRole("button", { name: "Narrate this scene" }).click();
    await expect(page.locator(".actor-right")).toHaveClass(/talking/);
    await expect(page.locator(".speech-bubble")).toHaveAttribute(
      "data-speaker",
      "right",
    );
    const bubble = (await page.locator(".speech-bubble").boundingBox())!;
    const heads = await page
      .locator(".scene-cast .actor .fr-head")
      .evaluateAll((nodes) =>
        nodes.map((node) => node.getBoundingClientRect().top),
      );
    expect(bubble.y + bubble.height).toBeLessThanOrEqual(Math.min(...heads));
    await expect(page.locator(".scene-subtitles p")).toHaveAttribute(
      "lang",
      "en",
    );
    await finishNarration(page);
    await expect(page.locator(".scene-subtitles p")).toHaveAttribute(
      "lang",
      locale,
    );
    await expect(page.locator(".actor-left")).toHaveClass(/talking/);
    await expect(page.locator(".speech-bubble")).toHaveAttribute(
      "data-speaker",
      "left",
    );
    await expect(page.locator(".actor-right")).not.toHaveClass(/talking/);
    await page.evaluate(() =>
      (window as unknown as { __speechQA: QA }).__speechQA.finish(),
    );
    await expect(page.locator(".actor.talking")).toHaveCount(0);
    await page.getByRole("button", { name: "Narrate this scene" }).click();
    await page
      .getByRole("button", { name: "Stop narration", exact: true })
      .click();
    const before = await page.evaluate(
      () => (window as unknown as { __speechQA: QA }).__speechQA.plays.length,
    );
    await page.evaluate(() =>
      (window as unknown as { __speechQA: QA }).__speechQA.lateEnd(),
    );
    expect(
      await page.evaluate(
        () => (window as unknown as { __speechQA: QA }).__speechQA.plays.length,
      ),
    ).toBe(before);
    await expect(page.locator(".actor.talking")).toHaveCount(0);
    await page.getByRole("button", { name: "Step into the story" }).click();
    await page.locator('[data-choice-id="model"]').click();
    await expect(page.locator(".actor-right")).toHaveClass(/talking/);
    await expect(page.locator(".speech-bubble")).toHaveAttribute(
      "data-speaker",
      "right",
    );
    await expect(page.locator(".scene-subtitles p")).toHaveAttribute(
      "lang",
      locale,
    );
  });

for (const language of [
  { id: "de-DE", name: "German", phrase: "Ich suche meinen Koffer" },
  { id: "ja-JP", name: "Japanese", phrase: "私のスーツケースを探しています。" },
])
  test(`${language.name}: six stories, native voice and microphone locale`, async ({
    page,
  }) => {
    await fakeSpeech(page);
    page.on("dialog", (d) => d.accept());
    await page.goto("/stories?view=stories");
    await page
      .getByRole("combobox", { name: "Language", exact: true })
      .selectOption(language.id);
    await expect(page.locator(".story-card")).toHaveCount(6);
    await expect(
      page.getByText(`18 draft chapters in ${language.name}.`, {
        exact: false,
      }),
    ).toBeVisible();
    await page
      .locator(".story-card")
      .first()
      .locator(".chapter-list button")
      .first()
      .click();
    await loadVoices(page);
    await page.getByRole("button", { name: "Step into the story" }).click();
    await page.locator('[data-choice-id="model"]').click();
    expect(
      await page.evaluate(
        () =>
          (window as unknown as { __speechQA: QA }).__speechQA.plays.at(-1)
            ?.lang,
      ),
    ).toBe(language.id);
    await page.getByRole("button", { name: "Speak your answer" }).click();
    expect(
      await page.evaluate(
        () =>
          (window as unknown as { __speechQA: QA }).__speechQA.recorders.at(-1)
            ?.lang,
      ),
    ).toBe(language.id);
    await page.evaluate(
      (text) =>
        (window as unknown as { __speechQA: QA }).__speechQA.emit(text, true),
      language.phrase,
    );
    await page.getByRole("button", { name: "Stop and send voice" }).click();
    await expect(page.locator(".progress")).toHaveAttribute(
      "aria-label",
      "Chapter progress 14 percent",
    );
    await expect(
      page.getByRole("group", { name: "Walkable story world", exact: true }),
    ).toHaveAttribute("data-earned", "1");
    await page.screenshot({
      path: `test-results/player-${language.id}.png`,
      fullPage: true,
    });
  });

test("narrated story mode follows successful progress once, keeps a continuous cast and stops on request", async ({
  page,
}) => {
  await fakeSpeech(page);
  await begin(page);
  await loadVoices(page);
  await page.getByRole("button", { name: "Step into the story" }).click();
  await expect(page.locator(".story-beat")).toContainText("luggage belt");
  await expect(page.locator(".story-mission")).toContainText("blue case");
  await page
    .getByRole("button", { name: "Start narrated story", exact: true })
    .click();
  await expect(page.locator(".scene-subtitles")).toContainText("NARRATOR");
  await finishNarration(page);
  await expect(page.locator(".scene-subtitles")).toContainText("LUCÍA");
  await page.evaluate(() => {
    document
      .querySelector(".actor-left")!
      .setAttribute("data-continuity", "same-conversation");
  });
  await typeAnswer(page, "Busco mi maleta");
  await page.getByRole("button", { name: "Send my response" }).click();
  await expect(page.locator(".story-beat")).toContainText("puts down her pen");
  await expect(page.locator(".latest-discovery")).toContainText(
    "blue notebook",
  );
  await expect(page.locator(".actor-left")).toHaveAttribute(
    "data-continuity",
    "same-conversation",
  );
  await expect(page.locator(".scene-subtitles")).toContainText("NARRATOR");
  const count = await page.evaluate(
    () => (window as unknown as { __speechQA: QA }).__speechQA.plays.length,
  );
  await page.getByRole("button", { name: "Get a hint", exact: true }).click();
  expect(
    await page.evaluate(
      () => (window as unknown as { __speechQA: QA }).__speechQA.plays.length,
    ),
  ).toBe(count);
  await page
    .getByRole("button", { name: "Stop narration", exact: true })
    .click();
  await expect(
    page.getByRole("button", { name: "Start narrated story" }),
  ).toHaveAttribute("aria-pressed", "false");
  await typeAnswer(page, "Es roja");
  await page.getByRole("button", { name: "Send my response" }).click();
  await expect(page.locator(".cinematic-stage")).toHaveAttribute(
    "data-speaking",
    "none",
  );
  await expect(page.locator(".story-beat")).toContainText(
    "name appears: Mateo",
  );
  await page.locator(".typed-reply summary").click();
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.screenshot({
    path: "test-results/immersive-story-desktop.png",
    fullPage: true,
    animations: "disabled",
  });
});

test("interim-only or failed recognition never auto-submits a partial response", async ({
  page,
}) => {
  await fakeSpeech(page);
  await begin(page);
  await page.getByRole("button", { name: "Step into the story" }).click();
  const id = new URL(page.url()).searchParams.get("play");
  for (const fail of [false, true]) {
    await page.getByRole("button", { name: "Speak your answer" }).click();
    await page.evaluate((fail) => {
      const q = (window as unknown as { __speechQA: QA }).__speechQA;
      q.emit("Busco mi maleta", false);
      if (fail) q.error("network");
      else q.endMic();
    }, fail);
    await expect(
      page.getByRole("button", { name: "Speak your answer" }),
    ).toBeVisible();
    expect(
      (await (await page.request.get(`/api/play/${id}`)).json()).data.node,
    ).toBe(0);
    await expect(page.getByLabel(/Your response/)).toHaveValue("");
  }
  await page.getByRole("button", { name: "Speak your answer" }).click();
  await page.evaluate(() => {
    const q = (window as unknown as { __speechQA: QA }).__speechQA;
    const receive = q.recorders.at(-1)!.onresult as (event: {
      results: unknown[];
    }) => void;
    receive({
      results: [
        {
          isFinal: true,
          length: 1,
          0: { transcript: "Busco mi maleta", confidence: 0.9 },
        },
        { isFinal: false, length: 1, 0: { transcript: "no", confidence: 0.9 } },
      ],
    });
    q.endMic();
  });
  await expect(page.locator(".play-feedback")).toContainText("incomplete");
  expect(
    (await (await page.request.get(`/api/play/${id}`)).json()).data.node,
  ).toBe(0);
});
