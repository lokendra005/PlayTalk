import { execFile } from "node:child_process";
import { existsSync } from "node:fs";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { promisify } from "node:util";
import { localeIds } from "../locales";
import { GameError } from "./game";
const execute = promisify(execFile);
export const MAX_AUDIO_BYTES = 2 * 1024 * 1024;
let running = false;
// Check converted 16 kHz mono PCM, so silence cannot become a guessed Whisper sentence.
export function hasAudioSignal(wav: Buffer) {
  for (let offset = 12; offset + 8 <= wav.length;) {
    const length = wav.readUInt32LE(offset + 4),
      start = offset + 8;
    if (wav.toString("ascii", offset, offset + 4) === "data") {
      const end = Math.min(wav.length, start + length);
      let active = 0;
      for (let frame = start; frame + 640 <= end; frame += 640) {
        let sum = 0,
          squared = 0;
        for (let i = frame; i < frame + 640; i += 2) {
          const value = wav.readInt16LE(i) / 32768;
          sum += value;
          squared += value * value;
        }
        if (squared / 320 - (sum / 320) ** 2 > 0.0005 ** 2 && ++active >= 3)
          return true;
      }
      return false;
    }
    offset = start + length + (length % 2);
  }
  return false;
}
function configuration(locale = "fr-FR") {
  // French/Spanish beginner probes regressed with Parakeet; keep their Whisper paths.
  const parakeet = process.env.LOCAL_PARAKEET === "true" && locale === "de-DE";
  return {
    parakeet,
    provider: parakeet ? "NVIDIA Parakeet v3" : "Local Whisper",
    binary: parakeet
      ? resolve(
          /*turbopackIgnore: true*/ process.env.PARAKEET_BIN ||
            "data/tools/nemo/runtime/nemo-speech-0.3.1-macos-aarch64-metal/bin/nemo-speech",
        )
      : process.env.WHISPER_BIN || "/opt/homebrew/bin/whisper-cli",
    ffmpeg: process.env.FFMPEG_BIN || "/opt/homebrew/bin/ffmpeg",
    model: resolve(
      /*turbopackIgnore: true*/
      parakeet
        ? process.env.PARAKEET_MODEL_PATH ||
            "data/models/parakeet-tdt-0.6b-v3.q8_0.gguf"
        : process.env.WHISPER_MODEL_PATH ||
            "data/models/ggml-large-v3-turbo-q5_0.bin",
    ),
  };
}
export function localSpeechStatus(locale = "fr-FR") {
  const c = configuration(locale);
  return {
    available:
      (c.parakeet || process.env.LOCAL_WHISPER === "true") &&
      [c.binary, c.ffmpeg, c.model].every((path) => existsSync(path)),
    provider: c.provider,
    languages: Object.fromEntries(
      localeIds.map((id) => {
        const engine = configuration(id);
        return [
          id,
          {
            provider: engine.provider,
            available:
              (engine.parakeet || process.env.LOCAL_WHISPER === "true") &&
              [engine.binary, engine.ffmpeg, engine.model].every((path) =>
                existsSync(path),
              ),
          },
        ];
      }),
    ),
  };
}
export function validateAudio(locale: string, type: string, bytes: number) {
  if (!(localeIds as readonly string[]).includes(locale))
    throw new GameError("LANGUAGE", "Choose one of the four story languages.");
  if (!/^audio\/(webm|mp4|ogg|wav|x-wav)(;|$)/i.test(type))
    throw new GameError(
      "AUDIO_TYPE",
      "Record an audio response with the microphone.",
      415,
    );
  if (bytes < 44)
    throw new GameError(
      "NO_SPEECH",
      "No audio was recorded. Check your microphone and try again.",
      422,
    );
  if (bytes > MAX_AUDIO_BYTES)
    throw new GameError(
      "AUDIO_LIMIT",
      "Keep your spoken response under 20 seconds.",
      413,
    );
}
export async function readAudio(request: Request) {
  if (Number(request.headers.get("content-length") || 0) > MAX_AUDIO_BYTES)
    throw new GameError("AUDIO_LIMIT", "Audio request is too large.", 413);
  const reader = request.body?.getReader();
  if (!reader) return Buffer.alloc(0);
  const chunks: Uint8Array[] = [];
  let size = 0;
  try {
    for (;;) {
      const part = await reader.read();
      if (part.done) break;
      size += part.value.byteLength;
      if (size > MAX_AUDIO_BYTES) {
        await reader.cancel();
        throw new GameError("AUDIO_LIMIT", "Audio request is too large.", 413);
      }
      chunks.push(part.value);
    }
  } finally {
    reader.releaseLock();
  }
  return Buffer.concat(chunks);
}
export async function transcribeAudio(
  locale: string,
  type: string,
  bytes: Buffer,
  signal?: AbortSignal,
) {
  validateAudio(locale, type, bytes.length);
  if (!localSpeechStatus(locale).available)
    throw new GameError(
      "SPEECH_UNAVAILABLE",
      "Local speech recognition is not configured on this server.",
      503,
    );
  if (running)
    throw new GameError(
      "SPEECH_BUSY",
      "Another response is being transcribed. Please try again in a moment.",
      429,
    );
  running = true;
  let directory: string | undefined;
  try {
    directory = await mkdtemp(join(tmpdir(), "playtalk-speech-"));
    const input = join(directory, "input"),
      wav = join(directory, "capture.wav"),
      output = join(directory, "result");
    await writeFile(input, bytes, { mode: 0o600 });
    const c = configuration(locale);
    await execute(
      c.ffmpeg,
      [
        "-nostdin",
        "-hide_banner",
        "-loglevel",
        "error",
        "-protocol_whitelist",
        "file,pipe",
        "-i",
        input,
        "-t",
        "22",
        "-vn",
        "-ac",
        "1",
        "-ar",
        "16000",
        "-c:a",
        "pcm_s16le",
        "-f",
        "wav",
        wav,
      ],
      { timeout: 15000, signal, maxBuffer: 1024 * 1024 },
    );
    if (!hasAudioSignal(await readFile(wav)))
      throw new GameError(
        "NO_SPEECH",
        "No clear speech was detected. Move closer and try again.",
        422,
      );
    await execute(
      c.binary,
      c.parakeet
        ? [
            "--quiet",
            "transcribe",
            wav,
            "--model",
            c.model,
            "--output",
            `${output}.txt`,
          ]
        : [
            "-m",
            c.model,
            "-f",
            wav,
            "-l",
            locale.slice(0, 2),
            "-otxt",
            "-of",
            output,
            "-nt",
            "-np",
          ],
      { timeout: 60000, signal, maxBuffer: 1024 * 1024 },
    );
    const text = (await readFile(`${output}.txt`, "utf8")).trim();
    if (!/[\p{L}\p{N}]/u.test(text) || /^\[.*\]$/.test(text))
      throw new GameError(
        "NO_SPEECH",
        "No clear speech was detected. Move closer and try again.",
        422,
      );
    return { text: text.slice(0, 500), provider: c.provider };
  } catch (e) {
    if (e instanceof GameError) throw e;
    throw new GameError(
      "TRANSCRIPTION",
      "This recording could not be transcribed. Check the microphone and try again, or type your response.",
      503,
    );
  } finally {
    try {
      if (directory) await rm(directory, { recursive: true, force: true });
    } finally {
      running = false;
    }
  }
}
