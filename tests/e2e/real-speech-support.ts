import { expect, type Page } from "@playwright/test";

type AudioInput = { asset: string; ended: boolean; cleanup: () => void };

// Only the microphone source is substituted; the codec, recognizer and game remain real.
export async function installAudioInput(page: Page) {
  await page.addInitScript(() => {
    const q = { asset: "", ended: false, cleanup: () => {} };
    Object.defineProperty(window, "__realVoiceQA", { value: q });
    Object.defineProperty(navigator.mediaDevices, "getUserMedia", {
      configurable: true,
      value: async () => {
        q.ended = false;
        const context = new AudioContext();
        await context.resume();
        const buffer = await context.decodeAudioData(
          await (await fetch(q.asset)).arrayBuffer(),
        );
        const destination = context.createMediaStreamDestination();
        const source = context.createBufferSource();
        source.buffer = buffer;
        source.connect(destination);
        source.onended = () => {
          q.ended = true;
        };
        q.cleanup = () => {
          destination.stream.getTracks().forEach((t) => t.stop());
          void context.close();
        };
        setTimeout(() => source.start(), 400);
        return destination.stream;
      },
    });
  });
}

export async function sendAudio(page: Page, asset: string) {
  await page.evaluate((asset) => {
    (window as unknown as { __realVoiceQA: AudioInput }).__realVoiceQA.asset =
      asset;
  }, asset);
  try {
    await page
      .getByRole("button", { name: "Speak your answer", exact: true })
      .click();
    await expect(page.locator(".live-transcript")).toContainText(
      "Listening in",
    );
    await expect
      .poll(
        () =>
          page.evaluate(
            () =>
              (window as unknown as { __realVoiceQA: AudioInput }).__realVoiceQA
                .ended,
          ),
        { timeout: 22000 },
      )
      .toBe(true);
    const response = page.waitForResponse(
      (r) => r.url().includes("/api/speech/transcribe"),
      { timeout: 75000 },
    );
    await page
      .getByRole("button", { name: "Stop and send voice", exact: true })
      .click();
    const result = await (await response).json();
    return result;
  } finally {
    await page.evaluate(() =>
      (
        window as unknown as { __realVoiceQA: AudioInput }
      ).__realVoiceQA.cleanup(),
    );
  }
}
