import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { mkdir, readFile, rename, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import {
  franceSpeechContent,
  franceRecordingPack,
  franceRecordingVoices,
  franceRecordingRepairs,
} from "../content/speech";
import { speechAssetId, type SpeechRecordings } from "../lib/recorded-speech";
import { hasAudioSignal } from "../lib/server/transcription";
const execute = promisify(execFile);
const directory = `public/audio/${franceRecordingPack}`;
const check = process.argv.includes("--check");
const entries = franceSpeechContent(),
  clips: string[] = [];
await mkdir(directory, { recursive: true });
for (const [index, entry] of entries.entries()) {
  const id = await speechAssetId(entry.locale, entry.text),
    file = `${directory}/${id}.wav`;
  let ready = false;
  try {
    const wav = await readFile(file);
    ready =
      wav.toString("ascii", 0, 4) === "RIFF" &&
      wav.toString("ascii", 8, 12) === "WAVE" &&
      hasAudioSignal(wav);
  } catch {}
  if (!ready) {
    if (check)
      throw new Error(
        `Missing NVIDIA recording: ${entry.locale} ${entry.text}`,
      );
    const temporary = `${directory}/${id}.tmp.wav`;
    await execute(
      process.env.PARAKEET_BIN ||
        "data/tools/nemo/runtime/nemo-speech-0.3.1-macos-aarch64-metal/bin/nemo-speech",
      [
        "--quiet",
        "synthesize",
        entry.text,
        "--language",
        entry.locale === "en-GB" ? "en-US" : entry.locale,
        "--voice",
        entry.locale === "fr-FR" ? "Sofia" : "John",
        "--seed",
        String(franceRecordingRepairs[entry.text] ?? 42),
        "--output",
        temporary,
        "--force",
      ],
      {
        timeout: 120000,
        maxBuffer: 1024 * 1024,
        env: {
          ...process.env,
          NEMO_SPEECH_MODEL_DIR: resolve("data/models/nemo"),
        },
      },
    );
    if (!hasAudioSignal(await readFile(temporary)))
      throw new Error(`Magpie produced empty audio: ${entry.text}`);
    await rename(temporary, file);
  }
  clips.push(id);
  if (!check && (index + 1) % 10 === 0)
    console.log(`NVIDIA recordings ${index + 1}/${entries.length}`);
}
const manifest: SpeechRecordings = {
  version: 1,
  pack: franceRecordingPack,
  voices: franceRecordingVoices,
  clips,
};
const target = "public/audio/france-manifest.json";
if (check) {
  const saved: SpeechRecordings = JSON.parse(await readFile(target, "utf8"));
  if (
    saved.pack !== manifest.pack ||
    JSON.stringify(saved.voices) !== JSON.stringify(manifest.voices) ||
    clips.some((id) => !saved.clips.includes(id))
  )
    throw new Error("France NVIDIA manifest is incomplete");
} else {
  await writeFile(`${target}.tmp`, JSON.stringify(manifest));
  await rename(`${target}.tmp`, target);
}
console.log(
  `${check ? "Verified" : "Generated"} ${clips.length} NVIDIA Magpie sentences`,
);
