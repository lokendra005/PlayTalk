import { test, expect } from "./fixtures";
import { chapters } from "../../content/catalog";
import { localeIds } from "../../lib/locales";
import { recordingPack } from "../../content/speech";
import { speechAssetId } from "../../lib/recorded-speech";
import { installAudioInput, sendAudio } from "./real-speech-support";
// An opt-in real codec/recognizer check using authored audio, not a human microphone accuracy test.
for (const locale of localeIds)
  test(`${locale}: real audio capture and configured recognizer submit a voice answer directly`, async ({
    page,
  }) => {
    test.skip(
      process.env.PLAYTALK_REAL_SPEECH !== "true",
      "Requires installed local recognition models and generated voice pack",
    );
    test.setTimeout(90000);
    const c = chapters.find(
      (c) => c.storyId === "suitcase" && c.number === 1 && c.locale === locale,
    )!;
    const id = await speechAssetId(locale, c.tasks[0].model);
    await installAudioInput(page);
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
    const play = new URL(page.url()).searchParams.get("play");
    const result = await sendAudio(page, `/audio/${recordingPack}/${id}.wav`);
    expect(result.ok).toBe(true);
    expect(result.data.provider).toBe(
      locale === "de-DE" ? "NVIDIA Parakeet v3" : "Local Whisper",
    );
    await expect(page.locator(".progress")).toHaveAttribute(
      "aria-label",
      "Chapter progress 14 percent",
      { timeout: 70000 },
    );
    await expect(page.getByLabel(/Your response/)).toHaveValue("");
    expect(
      (await (await page.request.get(`/api/play/${play}`)).json()).data.node,
    ).toBe(1);
    await page.screenshot({
      path: `test-results/real-voice-${locale}.png`,
      fullPage: true,
    });
  });
