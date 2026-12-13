import { afterEach, it, expect, vi } from "vitest";
import { execFile, type ChildProcess } from "node:child_process";
import { existsSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";
import {
  localSpeechStatus,
  readAudio,
  transcribeAudio,
  validateAudio,
  MAX_AUDIO_BYTES,
  hasAudioSignal,
} from "../lib/server/transcription";
import { origin } from "../lib/server/security";
vi.mock("node:child_process", () => ({ execFile: vi.fn() }));
afterEach(() => {
  vi.unstubAllEnvs();
  vi.clearAllMocks();
});
function wave(amplitude = 100, frames = 50) {
  const result = Buffer.alloc(44 + 640 * frames);
  result.write("RIFF");
  result.writeUInt32LE(result.length - 8, 4);
  result.write("WAVEfmt ", 8);
  result.writeUInt32LE(16, 16);
  result.writeUInt16LE(1, 20);
  result.writeUInt16LE(1, 22);
  result.writeUInt32LE(16000, 24);
  result.writeUInt32LE(32000, 28);
  result.writeUInt16LE(2, 32);
  result.writeUInt16LE(16, 34);
  result.write("data", 36);
  result.writeUInt32LE(result.length - 44, 40);
  for (let i = 44; i < result.length; i += 2)
    result.writeInt16LE(
      Math.round(amplitude * Math.sin(((i - 44) * Math.PI) / 80)),
      i,
    );
  return result;
}
it("rejects silent/background-floor captures and isolated spikes while accepting a quiet short signal", () => {
  expect(hasAudioSignal(wave(0))).toBe(false);
  expect(hasAudioSignal(wave(4))).toBe(false);
  expect(hasAudioSignal(wave(10000, 1))).toBe(false);
  expect(hasAudioSignal(wave(100, 3))).toBe(true);
  const padded = Buffer.concat([
    wave().subarray(0, 36),
    Buffer.from([74, 85, 78, 75, 1, 0, 0, 0, 0, 0]),
    wave().subarray(36),
  ]);
  expect(hasAudioSignal(padded)).toBe(true);
  expect(hasAudioSignal(Buffer.alloc(0))).toBe(false);
  const dc = wave(0);
  for (let i = 44; i < dc.length; i += 2) dc.writeInt16LE(1000, i);
  expect(hasAudioSignal(dc)).toBe(false);
});
it("accepts only bounded audio in the four target languages", () => {
  for (const locale of ["de-DE", "es-ES", "ja-JP", "fr-FR"])
    expect(() =>
      validateAudio(locale, "audio/webm;codecs=opus", 100),
    ).not.toThrow();
  expect(() => validateAudio("en-US", "audio/webm", 100)).toThrow(
    "four story languages",
  );
  expect(() => validateAudio("fr-FR", "text/html", 100)).toThrow(
    "Record an audio response",
  );
  expect(() => validateAudio("fr-FR", "audio/wav", 0)).toThrow("No audio");
  expect(() =>
    validateAudio("fr-FR", "audio/wav", MAX_AUDIO_BYTES + 1),
  ).toThrow("20 seconds");
});
it("bounds actual streamed bytes even without Content-Length", async () => {
  expect(
    await readAudio(
      new Request("http://localhost", {
        method: "POST",
        body: new Blob([new Uint8Array(100)]),
      }),
    ),
  ).toHaveLength(100);
  await expect(
    readAudio(
      new Request("http://localhost", {
        method: "POST",
        body: new Blob([new Uint8Array(MAX_AUDIO_BYTES + 1)]),
      }),
    ),
  ).rejects.toThrow("too large");
});
it("requires the same Origin for binary microphone requests and retains JSON validation elsewhere", () => {
  vi.stubEnv("APP_URL", "http://127.0.0.1:3000");
  const request = (site: string) =>
    new Request("http://127.0.0.1:3000/api/speech/transcribe", {
      headers: { Origin: site, "Content-Type": "audio/webm" },
    });
  expect(() => origin(request("https://elsewhere.example"), true)).toThrow(
    "PlayTalk app",
  );
  expect(() => origin(request("http://127.0.0.1:3000"), true)).not.toThrow();
  expect(() => origin(request("http://127.0.0.1:3000"))).toThrow(
    "JSON required",
  );
});
it("does not enable transcription without explicit local configuration", async () => {
  vi.stubEnv("LOCAL_WHISPER", "false");
  expect(localSpeechStatus().available).toBe(false);
  await expect(
    transcribeAudio("fr-FR", "audio/wav", Buffer.alloc(100)),
  ).rejects.toThrow("not configured");
});
it("deletes temporary audio and releases the engine after both success and decoder failure", async () => {
  vi.stubEnv("LOCAL_WHISPER", "true");
  for (const key of ["WHISPER_BIN", "FFMPEG_BIN", "WHISPER_MODEL_PATH"])
    vi.stubEnv(key, process.execPath);
  let directory = "",
    transcript = "Bonjour !",
    amplitude = 100,
    fail = true;
  vi.mocked(execFile).mockImplementation((...args: unknown[]) => {
    const flags = args[1] as string[];
    const done = args.at(-1) as (
      error: Error | null,
      stdout: string,
      stderr: string,
    ) => void;
    if (flags.includes("-protocol_whitelist")) {
      directory = dirname(flags[flags.indexOf("-i") + 1]);
      expect(flags[flags.indexOf("-protocol_whitelist") + 1]).toBe("file,pipe");
      if (!fail) writeFileSync(flags.at(-1)!, wave(amplitude));
      done(fail ? new Error("decoder") : null, "", "");
    } else {
      expect(flags[flags.indexOf("-l") + 1]).toBe("fr");
      writeFileSync(`${flags[flags.indexOf("-of") + 1]}.txt`, transcript);
      done(null, "", "");
    }
    return {} as ChildProcess;
  });
  await expect(
    transcribeAudio("fr-FR", "audio/wav", Buffer.alloc(100)),
  ).rejects.toThrow("could not be transcribed");
  expect(existsSync(directory)).toBe(false);
  fail = false;
  await expect(
    transcribeAudio("fr-FR", "audio/wav", Buffer.alloc(100)),
  ).resolves.toMatchObject({ text: "Bonjour !" });
  expect(existsSync(directory)).toBe(false);
  const calls = vi.mocked(execFile).mock.calls.length;
  amplitude = 0;
  await expect(
    transcribeAudio("fr-FR", "audio/wav", Buffer.alloc(100)),
  ).rejects.toThrow("No clear speech");
  expect(vi.mocked(execFile).mock.calls.length).toBe(calls + 1);
  expect(existsSync(directory)).toBe(false);
  amplitude = 100;
  for (transcript of ["...", "。！？", "[Music]"]) {
    await expect(
      transcribeAudio("fr-FR", "audio/wav", Buffer.alloc(100)),
    ).rejects.toThrow("No clear speech");
    expect(existsSync(directory)).toBe(false);
  }
});

it("uses Parakeet for validated German and preserves Whisper for the other three locales", async () => {
  vi.stubEnv("LOCAL_PARAKEET", "true");
  vi.stubEnv("LOCAL_WHISPER", "false");
  for (const key of [
    "PARAKEET_BIN",
    "PARAKEET_MODEL_PATH",
    "WHISPER_BIN",
    "WHISPER_MODEL_PATH",
    "FFMPEG_BIN",
  ])
    vi.stubEnv(key, process.execPath);
  expect(localSpeechStatus("de-DE")).toMatchObject({
    available: true,
    provider: "NVIDIA Parakeet v3",
    languages: {
      "de-DE": { available: true },
      "es-ES": { available: false, provider: "Local Whisper" },
      "fr-FR": { available: false, provider: "Local Whisper" },
      "ja-JP": { available: false, provider: "Local Whisper" },
    },
  });
  vi.stubEnv("LOCAL_WHISPER", "true");
  const flagsSeen: string[][] = [];
  vi.mocked(execFile).mockImplementation((...args: unknown[]) => {
    const flags = args[1] as string[];
    const done = args.at(-1) as (
      error: Error | null,
      stdout: string,
      stderr: string,
    ) => void;
    if (flags.includes("-protocol_whitelist"))
      writeFileSync(flags.at(-1)!, wave());
    else {
      flagsSeen.push(flags);
      if (flags.includes("transcribe"))
        writeFileSync(flags[flags.indexOf("--output") + 1], "Guten Tag.");
      else
        writeFileSync(
          `${flags[flags.indexOf("-of") + 1]}.txt`,
          flags[flags.indexOf("-l") + 1] === "fr" ? "Bonjour." : "こんにちは",
        );
    }
    done(null, "", "");
    return {} as ChildProcess;
  });
  await expect(
    transcribeAudio("de-DE", "audio/wav", Buffer.alloc(100)),
  ).resolves.toMatchObject({
    text: "Guten Tag.",
    provider: "NVIDIA Parakeet v3",
  });
  await expect(
    transcribeAudio("fr-FR", "audio/wav", Buffer.alloc(100)),
  ).resolves.toMatchObject({ text: "Bonjour.", provider: "Local Whisper" });
  await expect(
    transcribeAudio("ja-JP", "audio/wav", Buffer.alloc(100)),
  ).resolves.toMatchObject({ text: "こんにちは", provider: "Local Whisper" });
  expect(flagsSeen[0]).toContain("transcribe");
  expect(flagsSeen[0]).not.toContain("-l");
  expect(flagsSeen[1][flagsSeen[1].indexOf("-l") + 1]).toBe("fr");
  expect(flagsSeen[2][flagsSeen[2].indexOf("-l") + 1]).toBe("ja");
});
