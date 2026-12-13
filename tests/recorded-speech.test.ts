import { it, expect } from "vitest";
import { createHash } from "node:crypto";
import {
  existsSync,
  readFileSync,
  openSync,
  readSync,
  closeSync,
} from "node:fs";
import { isSpeechRecordings, speechAssetId } from "../lib/recorded-speech";
import {
  recordingPack,
  recordingVoices,
  speechContent,
} from "../content/speech";
import { hasAudioSignal } from "../lib/server/transcription";
it("uses identical opaque audio keys in Node and the browser, preserving locale and Unicode", async () => {
  for (const locale of ["fr-FR", "de-DE", "es-ES", "ja-JP"]) {
    const text = "Bonjour。こんにちは";
    expect(await speechAssetId(locale, text)).toBe(
      createHash("sha256").update(`${locale}\n${text}`).digest("hex"),
    );
  }
  expect(await speechAssetId("fr-FR", "Bonjour")).not.toBe(
    await speechAssetId("de-DE", "Bonjour"),
  );
});
it("rejects malformed or unsafe recording manifests", () => {
  const valid = {
    version: 1,
    pack: "a".repeat(16),
    voices: { "fr-FR": "Audrey (Premium)" },
    clips: ["b".repeat(64)],
  };
  expect(isSpeechRecordings(valid)).toBe(true);
  for (const value of [
    null,
    {},
    { ...valid, pack: "../outside" },
    { ...valid, clips: ["https://elsewhere/audio"] },
    { ...valid, voices: { "fr-FR": {} } },
  ])
    expect(isSpeechRecordings(value)).toBe(false);
});
it.skipIf(!existsSync("public/audio/manifest.json"))(
  "the generated premium pack covers every authored speakable segment with real WAV files",
  async () => {
    const manifest = JSON.parse(
      readFileSync("public/audio/manifest.json", "utf8"),
    );
    expect(isSpeechRecordings(manifest)).toBe(true);
    expect(manifest.pack).toBe(recordingPack);
    expect(manifest.voices).toEqual(recordingVoices);
    for (const { locale, text } of speechContent()) {
      const id = await speechAssetId(locale, text);
      expect(manifest.clips).toContain(id);
      const fd = openSync(`public/audio/${manifest.pack}/${id}.wav`, "r");
      const header = Buffer.alloc(12);
      try {
        expect(readSync(fd, header, 0, 12, 0)).toBe(12);
      } finally {
        closeSync(fd);
      }
      expect(header.toString("ascii", 0, 4)).toBe("RIFF");
      expect(header.toString("ascii", 8, 12)).toBe("WAVE");
      expect(
        hasAudioSignal(readFileSync(`public/audio/${manifest.pack}/${id}.wav`)),
        `${locale}: ${text}`,
      ).toBe(true);
    }
  },
);
