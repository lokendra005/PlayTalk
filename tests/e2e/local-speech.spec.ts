import { test, expect, type Page, type Route } from "./fixtures";
import { chooseAnswer, typeAnswer } from "./support";
type MicQA = {
  deny: boolean;
  holdPermission: boolean;
  resolvePermission: () => void;
  stoppedTracks: number;
  recorders: { stop: () => void }[];
};
async function localMic(page: Page, locale = "fr-FR") {
  await page.route("**/api/speech/status", (r) =>
    r.fulfill({
      json: { ok: true, data: { available: true, provider: "Local Whisper" } },
    }),
  );
  await page.addInitScript(() => {
    const stream = {
      getTracks: () => [
        {
          stop: () => {
            qa.stoppedTracks++;
          },
        },
      ],
    };
    let resolvePermission: ((value: typeof stream) => void) | undefined;
    class Recorder {
      state = "inactive";
      mimeType = "audio/webm";
      onstart: (() => void) | null = null;
      onstop: (() => void) | null = null;
      ondataavailable: ((event: { data: Blob }) => void) | null = null;
      onerror: (() => void) | null = null;
      constructor() {
        qa.recorders.push(this);
      }
      static isTypeSupported(type: string) {
        return type.startsWith("audio/webm");
      }
      start() {
        this.state = "recording";
        this.onstart?.();
      }
      stop() {
        this.state = "inactive";
        this.ondataavailable?.({
          data: new Blob([new Uint8Array(100)], { type: this.mimeType }),
        });
        this.onstop?.();
      }
    }
    const qa = {
      deny: false,
      holdPermission: false,
      stoppedTracks: 0,
      recorders: [] as Recorder[],
      resolvePermission: () => resolvePermission?.(stream),
    };
    Object.defineProperty(navigator, "mediaDevices", {
      configurable: true,
      value: {
        getUserMedia: async () => {
          if (qa.deny) throw new DOMException("denied", "NotAllowedError");
          if (qa.holdPermission)
            return new Promise<typeof stream>((resolve) => {
              resolvePermission = resolve;
            });
          return stream;
        },
      },
    });
    Object.defineProperty(window, "MediaRecorder", {
      configurable: true,
      value: Recorder,
    });
    Object.defineProperty(window, "__localMic", { value: qa });
  });
  page.on("dialog", () => {
    throw new Error(
      "Microphone consent must stay in the page, without blocking dialogs",
    );
  });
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
  await page.getByRole("button", { name: "Step into the story" }).click();
}
for (const sample of [
  { locale: "fr-FR", text: "Je cherche ma valise." },
  { locale: "de-DE", text: "Ich suche meinen Koffer." },
  { locale: "es-ES", text: "Busco mi maleta." },
  { locale: "ja-JP", text: "私のスーツケースを探しています。" },
])
  test(`${sample.locale}: local capture submits voice directly without displaying raw text`, async ({
    page,
  }) => {
    await localMic(page, sample.locale);
    let uploads = 0;
    await page.route("**/api/speech/transcribe*", async (route) => {
      expect(new URL(route.request().url()).searchParams.get("locale")).toBe(
        sample.locale,
      );
      expect(route.request().headers()["content-type"]).toContain("audio/webm");
      expect(route.request().postDataBuffer()!.length).toBe(100);
      uploads++;
      await route.fulfill({
        json: {
          ok: true,
          data: { text: sample.text, provider: "Local Whisper" },
        },
      });
    });
    await page.getByRole("button", { name: "Speak your answer" }).click();
    await expect(page.locator(".live-transcript")).toContainText(
      "Listening in",
    );
    await page.getByRole("button", { name: "Stop and send voice" }).click();
    await expect(page.getByLabel(/Your response/)).toHaveValue("");
    await expect(page.locator(".progress")).toHaveAttribute(
      "aria-label",
      "Chapter progress 14 percent",
    );
    expect(uploads).toBe(1);
    expect(
      await page.evaluate(
        () =>
          (window as unknown as { __localMic: MicQA }).__localMic.stoppedTracks,
      ),
    ).toBeGreaterThan(0);
    await expect(page.locator(".progress")).toHaveAttribute(
      "aria-label",
      "Chapter progress 14 percent",
    );
  });
test("local microphone denial preserves typed text; cancelling pending permission releases a late stream", async ({
  page,
}) => {
  await localMic(page);
  await typeAnswer(page, "Keep my typed answer");
  await page.evaluate(() => {
    (window as unknown as { __localMic: MicQA }).__localMic.deny = true;
  });
  await page.getByRole("button", { name: "Speak your answer" }).click();
  await expect(page.locator(".play-feedback")).toContainText(
    "Microphone access was denied",
  );
  await expect(page.getByLabel(/Your response/)).toHaveValue(
    "Keep my typed answer",
  );
  await page.evaluate(() => {
    const q = (window as unknown as { __localMic: MicQA }).__localMic;
    q.deny = false;
    q.holdPermission = true;
  });
  await page.getByRole("button", { name: "Speak your answer" }).click();
  await page.getByRole("button", { name: "Cancel microphone" }).click();
  await page.evaluate(() =>
    (window as unknown as { __localMic: MicQA }).__localMic.resolvePermission(),
  );
  await expect
    .poll(() =>
      page.evaluate(
        () =>
          (window as unknown as { __localMic: MicQA }).__localMic.stoppedTracks,
      ),
    )
    .toBeGreaterThan(0);
  expect(
    await page.evaluate(
      () =>
        (window as unknown as { __localMic: MicQA }).__localMic.recorders
          .length,
    ),
  ).toBe(0);
  await expect(page.getByLabel(/Your response/)).toHaveValue(
    "Keep my typed answer",
  );
});
test("Send keeps an unmatched typed draft and selected card available to correct, including saved-request retry", async ({
  page,
}) => {
  await localMic(page);
  await page.locator('[data-choice-id="model"]').click();
  await typeAnswer(page, "Bonjour");
  let lose = true;
  await page.route("**/api/play/*/action", async (route) => {
    if (lose) {
      lose = false;
      await route.fetch();
      await route.abort("failed");
    } else await route.continue();
  });
  await page.getByRole("button", { name: "Send my response" }).click();
  await page.getByRole("button", { name: "Retry saved request" }).click();
  await expect(page.getByLabel(/Your response/)).toHaveValue("Bonjour");
  await expect(page.locator('[data-choice-id="model"]')).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await expect(page.locator(".play-feedback")).toContainText(
    "I couldn’t match",
  );
  await typeAnswer(page, "Je cherche ma valise");
  await page.getByRole("button", { name: "Send my response" }).click();
  await expect(page.locator(".progress")).toHaveAttribute(
    "aria-label",
    "Chapter progress 14 percent",
  );
  await expect(page.getByLabel(/Your response/)).toHaveValue("");
  await expect(page.locator(".play-feedback")).toContainText("Nice work");
});
test("spontaneous recorder stop enters finalization; leaving the story aborts upload and ignores late text", async ({
  page,
}) => {
  await localMic(page);
  let held: Route | undefined;
  await page.route("**/api/speech/transcribe*", (route) => {
    held = route;
  });
  await page.getByRole("button", { name: "Speak your answer" }).click();
  await page.evaluate(() =>
    (window as unknown as { __localMic: MicQA }).__localMic.recorders
      .at(-1)!
      .stop(),
  );
  await expect(
    page.getByRole("button", { name: "Sending voice answer…" }),
  ).toBeDisabled();
  await expect.poll(() => !!held).toBe(true);
  await page.getByRole("button", { name: "Stories", exact: true }).click();
  await held!
    .fulfill({
      json: { ok: true, data: { text: "Late text must not be applied" } },
    })
    .catch(() => {});
  await page
    .locator(".story-card")
    .first()
    .locator(".chapter-list button")
    .first()
    .click();
  await expect(page.getByLabel(/Your response/)).toHaveValue("");
  await expect(
    page.getByRole("button", { name: "Speak your answer" }),
  ).toBeVisible();
});
test("an unmatched spoken route keeps the response and explains how to continue", async ({
  page,
}) => {
  await localMic(page);
  for (let i = 0; i < 3; i++) await chooseAnswer(page);
  await expect(
    page.getByText("YOUR STORY, YOUR CHOICE", { exact: true }),
  ).toBeVisible();
  await typeAnswer(page, "Bonjour");
  await page.getByRole("button", { name: "Send my response" }).click();
  await expect(page.getByLabel(/Your response/)).toHaveValue("Bonjour");
  await expect(page.locator(".play-feedback")).toContainText(
    "Try saying one of the route choices",
  );
  await expect(page.locator(".progress")).toHaveAttribute(
    "aria-label",
    "Chapter progress 43 percent",
  );
});

test("live input level distinguishes a flat signal and detected sound, releasing its context on Stop", async ({
  page,
}) => {
  await localMic(page);
  await page.evaluate(() => {
    let amplitude = 0;
    const q = {
      set: (value: number) => {
        amplitude = value;
      },
      closed: 0,
    };
    class InputContext {
      state = "running";
      resume() {
        return Promise.resolve();
      }
      close() {
        this.state = "closed";
        q.closed++;
        return Promise.resolve();
      }
      createMediaStreamSource() {
        return { connect() {}, disconnect() {} };
      }
      createAnalyser() {
        return {
          fftSize: 1024,
          getFloatTimeDomainData(samples: Float32Array) {
            samples.fill(amplitude);
          },
        };
      }
    }
    Object.defineProperty(window, "AudioContext", {
      value: InputContext,
      configurable: true,
    });
    Object.defineProperty(window, "__inputLevelQA", { value: q });
  });
  await page.route("**/api/speech/transcribe*", (r) =>
    r.fulfill({ json: { ok: true, data: { text: "Je cherche ma valise." } } }),
  );
  await page.getByRole("button", { name: "Speak your answer" }).click();
  await expect(page.getByLabel("Microphone input level")).toHaveAttribute(
    "value",
    "0",
  );
  await expect(page.locator(".microphone-level")).toContainText(
    "No sound detected yet",
  );
  await page.evaluate(() =>
    (
      window as unknown as { __inputLevelQA: { set: (n: number) => void } }
    ).__inputLevelQA.set(0.05),
  );
  await expect
    .poll(() => page.getByLabel("Microphone input level").getAttribute("value"))
    .not.toBe("0");
  await expect(page.locator(".microphone-level")).toContainText(
    "Sound detected",
  );
  await page.getByRole("button", { name: "Stop and send voice" }).click();
  await expect(page.getByLabel(/Your response/)).toHaveValue("");
  await expect(page.locator(".progress")).toHaveAttribute(
    "aria-label",
    "Chapter progress 14 percent",
  );
  expect(
    await page.evaluate(
      () =>
        (window as unknown as { __inputLevelQA: { closed: number } })
          .__inputLevelQA.closed,
    ),
  ).toBeGreaterThan(0);
  await expect(page.getByLabel("Microphone input level")).toHaveCount(0);
});
test("a suspended input meter never blocks microphone capture or transcription", async ({
  page,
}) => {
  await localMic(page);
  await page.evaluate(() => {
    class SuspendedContext {
      state = "suspended";
      resume() {
        return new Promise(() => {});
      }
      close() {
        this.state = "closed";
        return Promise.resolve();
      }
      createMediaStreamSource() {
        return { connect() {}, disconnect() {} };
      }
      createAnalyser() {
        return {
          fftSize: 1024,
          getFloatTimeDomainData(samples: Float32Array) {
            samples.fill(0);
          },
        };
      }
    }
    Object.defineProperty(window, "AudioContext", {
      value: SuspendedContext,
      configurable: true,
    });
  });
  await page.route("**/api/speech/transcribe*", (r) =>
    r.fulfill({ json: { ok: true, data: { text: "Je cherche ma valise." } } }),
  );
  await page.getByRole("button", { name: "Speak your answer" }).click();
  await expect(page.locator(".live-transcript")).toContainText(
    "Listening in French",
  );
  await page.getByRole("button", { name: "Stop and send voice" }).click();
  await expect(page.getByLabel(/Your response/)).toHaveValue("");
  await expect(page.locator(".progress")).toHaveAttribute(
    "aria-label",
    "Chapter progress 14 percent",
  );
});

test("an approximate voice answer advances once and retries a lost response without exposing raw text", async ({
  page,
}) => {
  await localMic(page);
  await page.route("**/api/speech/transcribe*", (r) =>
    r.fulfill({ json: { ok: true, data: { text: "Je cherche ma balise" } } }),
  );
  let lose = true;
  await page.route("**/api/play/*/action", async (route) => {
    if (lose) {
      lose = false;
      await route.fetch();
      await route.abort("failed");
    } else await route.continue();
  });
  await page.getByRole("button", { name: "Speak your answer" }).click();
  await page.getByRole("button", { name: "Stop and send voice" }).click();
  await expect(
    page.getByRole("button", { name: "Speak your answer" }),
  ).toBeDisabled();
  await page.getByRole("button", { name: "Retry saved request" }).click();
  await expect(page.locator(".progress")).toHaveAttribute(
    "aria-label",
    "Chapter progress 14 percent",
  );
  await expect(page.getByLabel(/Your response/)).toHaveValue("");
  await expect(page.locator("main")).not.toContainText("balise");
});

for (const [locale, wording] of [
  ["fr-FR", "Où se trouve le café, s’il vous plaît"],
  ["de-DE", "Wo finde ich das Café"],
  ["es-ES", "Dónde se encuentra el café"],
  ["ja-JP", "カフェの場所を教えてください"],
])
  test(`${locale}: a natural beginner question submits directly and advances beyond the branch`, async ({
    page,
  }) => {
    await localMic(page, locale);
    for (let i = 0; i < 3; i++) await chooseAnswer(page);
    await chooseAnswer(page, "0");
    await page.route("**/api/speech/transcribe*", (route) =>
      route.fulfill({ json: { ok: true, data: { text: wording } } }),
    );
    await page.getByRole("button", { name: "Speak your answer" }).click();
    await page.getByRole("button", { name: "Stop and send voice" }).click();
    await expect(page.locator(".progress")).toHaveAttribute(
      "aria-label",
      "Chapter progress 71 percent",
    );
    await expect(page.getByLabel(/Your response/)).toHaveValue("");
  });

for (const [locale, rough] of [
  ["fr-FR", "euh, la gare"],
  ["de-DE", "äh, Bahnhof"],
  ["es-ES", "eh, estación"],
  ["ja-JP", "ええと駅"],
])
  test(`${locale}: a relevant short voice answer advances with a selected card and safe retry`, async ({
    page,
  }) => {
    await localMic(page, locale);
    for (let i = 0; i < 3; i++) await chooseAnswer(page);
    await chooseAnswer(page, "0");
    await chooseAnswer(page);
    await page.locator('[data-choice-id="model"]').click();
    await expect(page.locator(".voice-note")).toContainText("Guided speaking");
    const fallback = await page
      .getByRole("button", { name: "Continue without microphone" })
      .boundingBox();
    const modelHelp = await page
      .getByRole("button", { name: "Show a model answer" })
      .boundingBox();
    expect(modelHelp!.y).toBeGreaterThanOrEqual(fallback!.y + fallback!.height);

    await page.route("**/api/speech/transcribe*", (route) =>
      route.fulfill({ json: { ok: true, data: { text: rough } } }),
    );
    const bodies: object[] = [];
    if (locale === "fr-FR")
      await page.route("**/api/play/*/action", async (route) => {
        bodies.push(route.request().postDataJSON());
        if (bodies.length === 1) {
          await route.fetch();
          await route.abort("failed");
        } else await route.continue();
      });
    await page.getByRole("button", { name: "Speak your answer" }).click();
    await page.getByRole("button", { name: "Stop and send voice" }).click();
    if (locale === "fr-FR") {
      await expect(
        page.getByRole("button", { name: "Retry saved request" }),
      ).toBeVisible();
      await expect(
        page.getByRole("button", { name: "Speak your answer" }),
      ).toBeDisabled();
      await page.getByRole("button", { name: "Retry saved request" }).click();
      expect(bodies).toHaveLength(2);
      expect(bodies[0]).toEqual(bodies[1]);
      expect(bodies[0]).toMatchObject({
        kind: "speech",
        choiceId: "model",
        text: rough,
      });
    }
    await expect(page.locator(".progress")).toHaveAttribute(
      "aria-label",
      "Chapter progress 86 percent",
    );
    await expect(page.locator(".play-feedback")).toContainText(
      "Nice work. The story is moving.",
    );
    await expect(page.getByLabel(/Your response/)).toHaveValue("");
    await expect(
      page.locator('.response-options button[aria-pressed="true"]'),
    ).toHaveCount(0);
  });
