import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { mkdir, readFile, rename, writeFile } from "node:fs/promises";
import {
  recordingVoices,
  recordingSettings,
  recordingPack,
  speechContent,
} from "../content/speech";
import { speechAssetId, type SpeechRecordings } from "../lib/recorded-speech";
import { hasAudioSignal } from "../lib/server/transcription";
const run = promisify(execFile);
const root = "public/audio";
const directory = `${root}/${recordingPack}`;
const check = process.argv.includes("--check");
await mkdir(directory, { recursive: true });
const clips: string[] = [];
const entries = speechContent();
let next = 0,
  completed = 0;
async function render() {
  for (;;) {
    const entry = entries[next++];
    if (!entry) return;
    const id = await speechAssetId(entry.locale, entry.text);
    const file = `${directory}/${id}.wav`;
    let ready = false;
    try {
      const data = await readFile(file);
      ready =
        data.length > 1000 &&
        data.toString("ascii", 0, 4) === "RIFF" &&
        data.toString("ascii", 8, 12) === "WAVE" &&
        hasAudioSignal(data);
    } catch {}
    if (!ready) {
      if (check) throw new Error(`Missing recorded ${entry.locale} clip ${id}`);
      const temporary = `${directory}/${id}.tmp.wav`;
      await run(
        "/usr/bin/say",
        [
          "-v",
          recordingVoices[entry.locale],
          "-r",
          String(recordingSettings.rate),
          "--file-format=WAVE",
          `--data-format=${recordingSettings.format}`,
          "-o",
          temporary,
          entry.text,
        ],
        { timeout: 60000 },
      );
      if (!hasAudioSignal(await readFile(temporary)))
        throw new Error(
          `The installed ${entry.locale} voice produced empty audio. Generate recordings with access to system speech services.`,
        );
      await rename(temporary, file);
    }
    clips.push(id);
    completed++;
    if (!check && completed % 50 === 0)
      console.log(`Rendered ${completed}/${entries.length} recorded phrases`);
  }
}
await Promise.all(Array.from({ length: 4 }, render));
const manifest: SpeechRecordings = {
  version: 1,
  pack: recordingPack,
  voices: recordingVoices,
  clips,
};
if (check) {
  const existing: SpeechRecordings = JSON.parse(
    await readFile(`${root}/manifest.json`, "utf8"),
  );
  if (
    existing.version !== 1 ||
    existing.pack !== recordingPack ||
    JSON.stringify(existing.voices) !== JSON.stringify(recordingVoices) ||
    clips.some((id) => !existing.clips.includes(id))
  )
    throw new Error("Recording manifest does not cover the current content");
} else {
  await writeFile(`${root}/manifest.tmp.json`, JSON.stringify(manifest));
  await rename(`${root}/manifest.tmp.json`, `${root}/manifest.json`);
}
console.log(
  `${check ? "Verified" : "Generated"} ${clips.length} recorded sentences in five voice locales`,
);
