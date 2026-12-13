import { nextFranceMoment } from "./france-support";
import { openFranceStory } from "./france-support";
import { test, expect } from "./fixtures";
import { execFile } from "node:child_process";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { promisify } from "node:util";
import { join } from "node:path";
import {
  franceBasics,
  franceSteps,
  franceCharacters,
} from "../../content/france";
import { cityProjects } from "../../content/france-city";
import { franceRecordingPack, recordingVoices } from "../../content/speech";
import { speechAssetId } from "../../lib/recorded-speech";
import { hasAudioSignal } from "../../lib/server/transcription";
import { installAudioInput, sendAudio } from "./real-speech-support";
const execute = promisify(execFile);
const profiles = {
  hesitant: [
    "Euh… bonjour",
    "Je… cherche… le plan",
    "Plus… lentement… s’il vous plaît",
    "Où… est… le café",
    "Un… café… s’il vous plaît",
    "Venez… avec… nous",
    "À… gauche",
  ],
  beginner: [
    "Bonjor",
    "Le plan",
    "Lentement, s’il vous plaît",
    "Le café",
    "Café s’il vous plaît",
    "Venez",
    "À gauche",
  ],
  phonetic: [
    "Bon joor",
    "Zhuh shersh luh plon",
    "Ploo lont mon seel voo play",
    "Oo ay luh caf ay",
    "Unn caf ay seel voo play",
    "Vuh nay ah veck noo",
    "Ah goash",
  ],
};
for (const profile of ["hesitant", "beginner", "phonetic"] as const)
  test(`France: real ${profile} audio and short retries complete thirteen festival and city tasks`, async ({
    page,
  }, info) => {
    test.skip(
      process.env.PLAYTALK_REAL_SPEECH !== "true",
      "Requires local Parakeet/Whisper, FFmpeg and installed native voices",
    );
    test.setTimeout(420000);
    page.setDefaultTimeout(15000);
    const directory = info.outputPath("audio");
    await mkdir(directory, { recursive: true });
    const assets = new Map<string, Buffer>(),
      records: object[] = [];
    const errors: string[] = [];
    page.on("pageerror", (e) => errors.push(e.message));
    await page.route("**/__france-audio/*", async (route) => {
      const audio = assets.get(new URL(route.request().url()).pathname);
      if (!audio) throw new Error("Missing generated voice probe");
      await route.fulfill({ body: audio, contentType: "audio/wav" });
    });
    await page.addInitScript(() => {
      localStorage.setItem("france-voice-consent", "yes");
      localStorage.setItem(
        "france-preferences",
        JSON.stringify({ audio: false, slow: true, english: true }),
      );
    });
    await installAudioInput(page);
    await page.goto("/");
    await openFranceStory(page);
    await page
      .getByRole("button", { name: "Start Level 1", exact: true })
      .click();
    expect(
      (await (await page.request.get("/api/speech/status")).json()).data
        .available,
    ).toBe(true);
    async function probe(id: string, text: string, voice: string) {
      const raw = join(directory, `${id}-raw.wav`),
        out = join(directory, `${id}.wav`);
      await execute(
        "/usr/bin/say",
        [
          "-v",
          voice,
          "-r",
          profile === "hesitant" ? "110" : "125",
          "--file-format=WAVE",
          "--data-format=LEI16@22050",
          "-o",
          raw,
          text,
        ],
        { timeout: 60000 },
      );
      expect(
        hasAudioSignal(await readFile(raw)),
        `Probe ${id} must contain sound`,
      ).toBe(true);
      await execute(
        "/opt/homebrew/bin/ffmpeg",
        [
          "-nostdin",
          "-y",
          "-i",
          raw,
          "-af",
          "adelay=200,apad=pad_dur=0.4,volume=0.6",
          out,
        ],
        { timeout: 15000 },
      );
      const url = `/__france-audio/${id}.wav`;
      assets.set(url, await readFile(out));
      return url;
    }
    const state = async () =>
      (await (await page.request.get("/api/france", { maxRetries: 2 })).json())
        .data;
    async function speakWithRetry(
      id: string,
      input: string,
      voice: string,
      short: string,
      advanced: (s: Awaited<ReturnType<typeof state>>) => boolean,
    ) {
      const before = await state();
      const result = await sendAudio(page, await probe(id, input, voice));
      expect(result.ok, JSON.stringify(result)).toBe(true);
      await expect
        .poll(async () => (await state()).version)
        .toBeGreaterThan(before.version);
      const initial = await state();
      const firstTry = advanced(initial);
      if (profile === "beginner")
        expect(
          firstTry,
          JSON.stringify({ id, input, transcript: result.data.text }),
        ).toBe(true);
      let recovery = null;
      if (!firstTry) {
        expect(
          initial.evidence.find(
            (e: { outcome: string }) => e.outcome === "unmatched",
          )?.count || 0,
        ).toBe(
          (before.evidence.find(
            (e: { outcome: string }) => e.outcome === "unmatched",
          )?.count || 0) + 1,
        );
        const retry = await sendAudio(
          page,
          await probe(`${id}-short-retry`, short, recordingVoices["fr-FR"]),
        );
        expect(retry.ok, JSON.stringify(retry)).toBe(true);
        await writeFile(
          info.outputPath(`${id}-retry.json`),
          JSON.stringify(
            {
              input,
              initialTranscript: result.data.text,
              retryInput: short,
              retryTranscript: retry.data.text,
            },
            null,
            2,
          ),
        );
        await expect
          .poll(async () => advanced(await state()), { timeout: 20000 })
          .toBe(true);
        recovery = {
          input: short,
          transcript: retry.data.text,
          provider: retry.data.provider,
        };
      }
      return { result, firstTry, recovery, after: await state() };
    }
    let rejected = 0;
    async function rejectUnrelated(id: string) {
      const text = [
        "Les poissons dansent sur la lune.",
        "J’aime les dinosaures violets.",
        "My purple robot is dancing.",
      ][rejected++ % 3];
      const before = await state();
      const result = await sendAudio(
        page,
        await probe(
          `random-${id}`,
          text,
          recordingVoices[text.startsWith("My") ? "en-GB" : "fr-FR"],
        ),
      );
      expect(result.ok, JSON.stringify(result)).toBe(true);
      await expect
        .poll(async () => (await state()).version)
        .toBeGreaterThan(before.version);
      const after = await state();
      expect(
        after,
        JSON.stringify({ id, transcript: result.data.text }),
      ).toMatchObject({ step: before.step, basics: before.basics });
      if (before.activeProject)
        expect(after.projects[before.activeProject].stage).toBe(
          before.projects[before.activeProject].stage,
        );
      expect(
        after.evidence.find(
          (e: { outcome: string }) => e.outcome === "unmatched",
        )?.count || 0,
      ).toBe(
        (before.evidence.find(
          (e: { outcome: string }) => e.outcome === "unmatched",
        )?.count || 0) + 1,
      );
      records.push({
        check: "unrelated speech rejected",
        target: id,
        input: text,
        transcript: result.data.text,
        provider: result.data.provider,
        before: { step: before.step, basics: before.basics },
        after: { step: after.step, basics: after.basics },
      });
    }
    async function completeCity(project: (typeof cityProjects)[number]) {
      const index = cityProjects.indexOf(project),
        choice =
          project.choices[
            profile === "phonetic" ? [1, 0, 0][index] : [0, 1, 1][index]
          ],
        input =
          profile === "hesitant"
            ? [
                "Euh… bleu… s’il vous plaît",
                "Des… fleurs… s’il vous plaît",
                "Un… banc… s’il vous plaît",
              ][index]
            : profile === "beginner"
              ? ["Le ble", "Des fleurs", "Le bon"][index]
              : [
                  "Vair seel voo play",
                  "Oon tahbl seel voo play",
                  "Oon lahmp mare see",
                ][index];
      await page.getByRole("button", { name: /^City quests \d of 3$/ }).click();
      await page
        .getByRole("dialog")
        .getByRole("button", {
          name: `Help ${franceCharacters[project.dialogue.person].name}`,
          exact: true,
        })
        .click();
      await expect(page.getByTestId("france-conversation")).toBeVisible();
      await page
        .getByRole("button", { name: "Give me a hint", exact: true })
        .click();
      await expect(page.locator(".fr-hint")).toContainText(
        project.dialogue.key,
      );
      await page.locator(`.fr-replies [data-choice-id="${choice.id}"]`).click();
      const before = await state();
      if (profile === "hesitant") await rejectUnrelated(`city-${project.id}`);
      const { result, firstTry, recovery, after } = await speakWithRetry(
        `city-${project.id}`,
        input,
        recordingVoices[profile === "phonetic" ? "en-GB" : "fr-FR"],
        choice.accepted[0],
        (s) =>
          s.projects[project.id]?.stage === 1 &&
          s.projects[project.id]?.choiceId === choice.id,
      );
      expect(after.step).toBe(before.step);
      records.push({
        task: `city-${project.id}`,
        profile,
        input,
        transcript: result.data.text,
        provider: result.data.provider,
        firstTry,
        recovery,
        choice: choice.id,
        evidence: after.evidence,
      });
      await expect(page.getByTestId("city-project-task")).toHaveAttribute(
        "data-stage",
        "1",
      );
      await expect(page.locator(".fr-typed-reply input")).toHaveCount(0);
      await page
        .getByRole("button", { name: "Collect my materials", exact: true })
        .click();
      await expect(page.getByTestId("city-project-task")).toHaveAttribute(
        "data-stage",
        "2",
      );
      await expect(page.getByTestId("carried-city-material")).toBeVisible();
      if (index === 1) {
        await page.reload();
        await expect(page.getByTestId("city-project-task")).toHaveAttribute(
          "data-stage",
          "2",
        );
        await expect(page.getByTestId("carried-city-material")).toBeVisible();
      }
      await page
        .getByRole("button", { name: "Place my city upgrade", exact: true })
        .click();
      await expect(page.getByTestId("city-project-task")).toHaveAttribute(
        "data-stage",
        "3",
      );
      await expect(
        page.locator(`[data-built-project="${project.id}"]`),
      ).toHaveAttribute("data-city-choice", choice.id);
      await expect(page.locator(".fr-city-memory")).toContainText(
        choice.memory.fr,
      );
      await page
        .getByRole("button", { name: "Continue my story", exact: true })
        .click();
      await expect(page.getByTestId("france-conversation")).toBeVisible();
      expect((await state()).step).toBe(before.step);
    }
    for (const [i, word] of franceBasics.entries()) {
      await page
        .getByRole("button", { name: "I’m ready", exact: true })
        .click();
      await page
        .locator(".fr-meaning-options")
        .getByRole("button", { name: word.responseEn, exact: true })
        .click();
      if (profile === "hesitant" && i === 0) {
        const before = await state();
        const id = await speechAssetId("fr-FR", "Merci !");
        const result = await sendAudio(
          page,
          `/audio/${franceRecordingPack}/${id}.wav`,
        );
        expect(result.ok).toBe(true);
        await expect
          .poll(async () => (await state()).version)
          .toBeGreaterThan(before.version);
        expect((await state()).basics).toBe(0);
        records.push({
          check: "different basic word rejected with model selected",
          transcript: result.data.text,
          provider: result.data.provider,
        });
      }
      const input =
        profile === "hesitant"
          ? ["Euh… bonjour", "Mer… ci", "S’il… vous… plaît"][i]
          : profile === "beginner"
            ? ["Bonjor", "Mer si", "S’il vous plai"][i]
            : ["Bon joor", "Mer see", "Seel voo play"][i];
      if (profile === "hesitant") await rejectUnrelated(word.id);
      const { result, firstTry, recovery } = await speakWithRetry(
        `basic-${i}`,
        input,
        recordingVoices[profile === "phonetic" ? "en-GB" : "fr-FR"],
        word.response,
        (s) => s.basics === i + 1,
      );
      await expect(page.getByTestId("france-pilot")).toHaveAttribute(
        "data-basics",
        String(i + 1),
        { timeout: 20000 },
      );
      expect((await state()).step).toBe(0);
      records.push({
        task: word.id,
        input,
        transcript: result.data.text,
        provider: result.data.provider,
        firstTry,
        recovery,
        basics: i + 1,
      });
    }
    await page
      .getByRole("button", { name: "Enter France · Level 2", exact: true })
      .click();
    await page.getByRole("button", { name: "Meet Lucie", exact: true }).click();
    await expect(page.getByTestId("france-conversation")).toBeVisible();
    if (profile === "hesitant") {
      const out = join(directory, "silence.wav");
      await execute("/opt/homebrew/bin/ffmpeg", [
        "-nostdin",
        "-y",
        "-f",
        "lavfi",
        "-i",
        "anullsrc=r=22050:cl=mono",
        "-t",
        "1",
        out,
      ]);
      assets.set("/__france-audio/silence.wav", await readFile(out));
      const silence = await sendAudio(page, "/__france-audio/silence.wav");
      expect(silence).toMatchObject({
        ok: false,
        error: { code: "NO_SPEECH" },
      });
      expect((await state()).step).toBe(0);
      records.push({ check: "silence", result: silence, step: 0 });
    }
    for (let i = 0; i < franceSteps.length; i++) {
      const project = cityProjects.find((project) => project.unlockStep === i);
      if (project) await completeCity(project);
      {
        if (i === 6)
          await page.getByRole("button", { name: "Show reply ideas" }).click();
        await page.locator('.fr-replies [data-choice-id="model"]').click();
      }
      if (profile === "hesitant") await rejectUnrelated(franceSteps[i].id);
      if (profile === "hesitant" && i === 1) {
        const previous = await state();
        const wrong = await probe(
          "wrong-phone",
          "Je cherche mon téléphone",
          recordingVoices["fr-FR"],
        );
        const result = await sendAudio(page, wrong);
        expect(result.ok).toBe(true);
        await expect
          .poll(async () => (await state()).version)
          .toBeGreaterThan(previous.version);
        expect((await state()).step).toBe(1);
        records.push({
          check: "wrong object rejected with model selected",
          transcript: result.data.text,
          result: (await state()).evidence,
        });
      }
      if (profile === "hesitant" && i === 5) {
        const before = await state();
        const id = await speechAssetId("fr-FR", franceSteps[i].foils[0][0]);
        const result = await sendAudio(
          page,
          `/audio/${franceRecordingPack}/${id}.wav`,
        );
        expect(result.ok).toBe(true);
        await expect
          .poll(async () => (await state()).version)
          .toBeGreaterThan(before.version);
        expect((await state()).step).toBe(5);
        records.push({
          check: "wrong invitation rejected with model selected",
          transcript: result.data.text,
          provider: result.data.provider,
        });
      }
      const started = Date.now();
      const { result, firstTry, recovery, after } = await speakWithRetry(
        `step-${i}`,
        profiles[profile][i],
        recordingVoices[profile === "phonetic" ? "en-GB" : "fr-FR"],
        franceSteps[i].accepted[1] || franceSteps[i].response,
        (s) => s.step === i + 1,
      );
      records.push({
        task: franceSteps[i].id,
        profile,
        input: profiles[profile][i],
        transcript: result.data.text,
        provider: result.data.provider,
        selectedModel: true,
        firstTry,
        recovery,
        elapsedMs: Date.now() - started,
        step: after.step,
        evidence: after.evidence,
      });
      await expect(page.getByTestId("france-pilot")).toHaveAttribute(
        "data-step",
        String(i + 1),
      );
      await expect(page.locator(".fr-typed-reply input")).toHaveCount(0);
      await nextFranceMoment(page);
      if (i < 6)
        await expect(page.getByTestId("france-conversation")).toBeVisible();
    }
    await expect(page.locator(".fr-ending")).toBeVisible();
    const final = await state();
    if (profile === "hesitant") expect(rejected).toBe(13);
    expect(final.completed).toBe(true);
    expect(final.projectOrder).toEqual(
      cityProjects.map((project) => project.id),
    );
    for (const project of cityProjects)
      expect(final.projects[project.id].stage).toBe(3);
    await expect(page.locator("[data-built-project]")).toHaveCount(3);
    await expect(page.locator(".fr-ending")).toContainText(
      "3/3 places carry your choices",
    );
    expect(
      final.evidence.filter(
        (e: { outcome: string }) => e.outcome === "recognition",
      ),
    ).toEqual([]);
    expect(errors).toEqual([]);
    await page.screenshot({
      path: info.outputPath(`france-${profile}-completed.png`),
      fullPage: true,
    });
    await writeFile(
      info.outputPath(`france-${profile}.json`),
      JSON.stringify(
        {
          profile,
          methodology:
            "Generated audio substituted only for microphone source; real MediaRecorder, codec, the configured local recognizer and server actions; provider is recorded per task. Not human accent evidence.",
          records,
          final,
        },
        null,
        2,
      ),
    );
  });
