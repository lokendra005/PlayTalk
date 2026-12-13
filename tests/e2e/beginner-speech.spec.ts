import { test, expect } from "./fixtures";
import { execFile } from "node:child_process";
import { readFile, writeFile, mkdir } from "node:fs/promises";
import { promisify } from "node:util";
import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { recordingVoices } from "../../content/speech";
import { installAudioInput, sendAudio } from "./real-speech-support";

const execute = promisify(execFile);
// Controlled synthetic pronunciation probes, not recordings of human beginners.
const samples = [
  {
    locale: "fr-FR",
    hesitant: [
      "Euh… je… cherche… valise",
      "Euh… rouge",
      "Mathieu",
      "Le… café",
      "Où se trouve… le café",
      "Euh… la gare",
      "Euh… je cherche… mon téléphone",
    ],
    phonetic: [
      "Zhuh shersh mah vah leez",
      "Ell ay roozh",
      "Mat you",
      "Luh caf ay",
      "Oo ay luh caf ay",
      "Oo ay lah gar",
      "Zhuh shersh mon tell ay fon",
    ],
    phoneticBranch: "Lah gar",
    wrong: "Je cherche mon téléphone",
  },
  {
    locale: "de-DE",
    hesitant: [
      "Ich… suche… mein Koffer",
      "Äh… rot",
      "Mateo",
      "Das… Café",
      "Wo finde ich… das Café",
      "Äh… Bahnhof",
      "Ich… suche… mein Telefon",
    ],
    phonetic: [
      "Eesh zoo kuh mine koff er",
      "Air ist rote",
      "Mah tay oh",
      "Dahs caf ay",
      "Voh ist dahs caf ay",
      "Voh ist dare barn hoff",
      "Eesh zoo kuh mine tell eh fone",
    ],
    phoneticBranch: "Dare barn hoff",
    wrong: "Ich suche mein Telefon",
  },
  {
    locale: "es-ES",
    hesitant: [
      "Eh… busco… maleta",
      "Eh… rojo",
      "Mateo",
      "El… café",
      "Dónde se encuentra… el café",
      "Eh… estación",
      "Busco… mi teléfono",
    ],
    phonetic: [
      "Boos koh mee mah leh tah",
      "Ess row hah",
      "Mah tay oh",
      "Ell caf ay",
      "Don day ess tah ell caf ay",
      "Don day ess tah lah ess tah see on",
      "Boos koh mee teh leh foh noh",
    ],
    phoneticBranch: "Lah ess tah see on",
    wrong: "Busco mi teléfono",
  },
  {
    locale: "ja-JP",
    hesitant: [
      "ええと… スーツケース… 探してます",
      "ええと… 赤",
      "マテオ",
      "カフェ… 行きます",
      "カフェ… どこにありますか",
      "ええと… 駅",
      "私の… 携帯電話… 探してます",
    ],
    phonetic: [
      "Watashi no soo tsoo kay soo oh saga shte mass",
      "Ah kai dess",
      "Mah teh oh",
      "Caf ay nee ee kee mass",
      "Caf ay wah doh koh dess kah",
      "Eh kee wah doh koh dess kah",
      "Watashi no kay tie den wah oh saga shte mass",
    ],
    phoneticBranch: "Eh kee nee ee kee mass",
    wrong: "私の携帯電話を探しています",
  },
];

for (const sample of samples)
  for (const profile of ["hesitant", "phonetic"] as const)
    test(`${sample.locale}: real ${profile} probes and short retries complete all seven voice actions`, async ({
      page,
    }, info) => {
      test.skip(
        process.env.PLAYTALK_REAL_SPEECH !== "true",
        "Requires local Whisper, FFmpeg and installed system voices",
      );
      test.setTimeout(300000);
      const directory = info.outputPath("synthetic-audio");
      await mkdir(directory, { recursive: true });
      const assets = new Map<string, Buffer>();
      const results: object[] = [];
      const actions: Record<string, unknown>[] = [];
      const errors: string[] = [];
      page.on("pageerror", (e) => errors.push(e.message));
      page.on("request", (r) => {
        if (/\/api\/play\/[^/]+\/action$/.test(r.url()))
          actions.push(r.postDataJSON());
      });
      await page.route("**/__test-beginner-audio/*", async (route) => {
        const audio = assets.get(new URL(route.request().url()).pathname);
        if (!audio) throw new Error("Missing synthetic audio fixture");
        await route.fulfill({ contentType: "audio/wav", body: audio });
      });
      async function speechAsset(
        id: string,
        text: string,
        voice: string,
        rate: number,
      ) {
        const raw = join(directory, `${id}.raw.wav`);
        const file = join(directory, `${id}.wav`);
        await execute(
          "/usr/bin/say",
          [
            "-v",
            voice,
            "-r",
            String(rate),
            "--file-format=WAVE",
            "--data-format=LEI16@22050",
            "-o",
            raw,
            text,
          ],
          { timeout: 60000 },
        );
        await execute(
          "/opt/homebrew/bin/ffmpeg",
          [
            "-nostdin",
            "-y",
            "-i",
            raw,
            "-af",
            "adelay=200,apad=pad_dur=0.4,volume=0.5",
            file,
          ],
          { timeout: 15000 },
        );
        const url = `/__test-beginner-audio/${id}.wav`;
        assets.set(url, await readFile(file));
        return url;
      }
      await installAudioInput(page);
      await page.goto("/stories?view=stories");
      await page
        .getByRole("combobox", { name: "Language", exact: true })
        .selectOption(sample.locale);
      await page
        .locator(".story-card")
        .first()
        .locator(".chapter-list button")
        .first()
        .click();
      await page.getByRole("button", { name: "Step into the story" }).click();
      const play = new URL(page.url()).searchParams.get("play");
      await expect(page.locator(".response-options button")).toHaveCount(3);
      actions.length = 0;
      // Retry connection resets on diagnostic GETs; gameplay POSTs keep their explicit retry assertions.
      const state = async () =>
        (
          await (
            await page.request.get(`/api/play/${play}`, { maxRetries: 2 })
          ).json()
        ).data;
      expect(
        (await (await page.request.get("/api/speech/status")).json()).data
          .available,
      ).toBe(true);
      let node = 0;
      let lost = false;
      const retry = sample.locale === "fr-FR" && profile === "phonetic";
      if (retry)
        await page.route(`**/api/play/${play}/action`, async (route) => {
          if (node === 4 && !lost) {
            lost = true;
            await route.fetch();
            await route.abort("failed");
          } else await route.continue();
        });
      try {
        if (profile === "hesitant") {
          await page.locator('[data-choice-id="model"]').click();
          const silence = join(directory, "silence.wav");
          await execute(
            "/opt/homebrew/bin/ffmpeg",
            [
              "-nostdin",
              "-y",
              "-f",
              "lavfi",
              "-i",
              "anullsrc=r=22050:cl=mono",
              "-t",
              "1",
              silence,
            ],
            { timeout: 15000 },
          );
          assets.set(
            "/__test-beginner-audio/silence.wav",
            await readFile(silence),
          );
          const silent = await sendAudio(
            page,
            "/__test-beginner-audio/silence.wav",
          );
          results.push({ kind: "silence", result: silent });
          expect(silent.ok).toBe(false);
          await expect(
            page.getByRole("button", {
              name: "Speak your answer",
              exact: true,
            }),
          ).toBeEnabled();
          expect((await state()).node).toBe(0);
          expect(actions).toHaveLength(0);
          const wrong = await sendAudio(
            page,
            await speechAsset(
              "wrong-object",
              sample.wrong,
              recordingVoices[sample.locale],
              115,
            ),
          );
          results.push({ kind: "wrong-object", result: wrong });
          expect(wrong.ok).toBe(true);
          await expect(page.locator(".play-feedback")).toContainText(
            "A little more help",
          );
          expect((await state()).node).toBe(0);
          const unrelated: Record<string, string> = {
            "fr-FR": "Les poissons dansent sur la lune",
            "de-DE": "Die Katze spielt im Garten",
            "es-ES": "Los pájaros cantan muy alto",
            "ja-JP": "今日は天気がいいです",
          };
          const randomBefore = await state();
          const random = await sendAudio(
            page,
            await speechAsset(
              "unrelated",
              unrelated[sample.locale],
              recordingVoices[sample.locale],
              130,
            ),
          );
          results.push({
            kind: "unrelated with model selected",
            result: random,
          });
          expect(random.ok).toBe(true);
          await expect
            .poll(async () => (await state()).version)
            .toBeGreaterThan(randomBefore.version);
          expect((await state()).node).toBe(0);
          await page.reload();
          await expect(page.locator(".voice-privacy")).toContainText(
            "Processed on this PlayTalk server",
          );
        }
        for (node = 0; node < 7; node++) {
          const before = await state();
          expect(before.node).toBe(node);
          const choice =
            node === 3 ? (profile === "phonetic" ? "1" : "0") : "model";
          const selected = profile !== "hesitant" || node !== 0;
          if (selected)
            await page.locator(`[data-choice-id="${choice}"]`).click();
          const index =
            profile === "phonetic" && node === 4
              ? 5
              : profile === "phonetic" && node === 5
                ? 4
                : node;
          const text =
            profile === "phonetic" && node === 3
              ? sample.phoneticBranch
              : sample[profile][index];
          const asset = await speechAsset(
            `node-${node}`,
            text,
            profile === "phonetic"
              ? "Daniel (Enhanced)"
              : recordingVoices[sample.locale],
            profile === "phonetic" ? 125 : 110,
          );
          const actionCount = actions.length;
          const recognized = await sendAudio(page, asset);
          results.push({
            node,
            expectedChoice: selected ? choice : null,
            input: text,
            recognized,
          });
          expect(recognized.ok, JSON.stringify(results.at(-1))).toBe(true);
          if (retry && node === 4) {
            await expect(
              page.getByRole("button", {
                name: "Retry saved request",
                exact: true,
              }),
            ).toBeVisible();
            await expect(
              page.getByRole("button", {
                name: "Speak your answer",
                exact: true,
              }),
            ).toBeDisabled();
            await page
              .getByRole("button", { name: "Retry saved request", exact: true })
              .click();
          }
          await expect
            .poll(async () => (await state()).version)
            .toBeGreaterThan(before.version);
          const firstTry = (await state()).node === node + 1;
          Object.assign(results.at(-1)!, { firstTry });
          if (!firstTry) {
            expect((await state()).node).toBe(node);
            const model = before.scene.options.find(
              (o: { id: string }) => o.id === choice,
            ).label;
            const recovery = await sendAudio(
              page,
              await speechAsset(
                `node-${node}-short-retry`,
                model,
                recordingVoices[sample.locale],
                130,
              ),
            );
            Object.assign(results.at(-1)!, {
              recovery: { input: model, recognized: recovery },
            });
            expect(recovery.ok, JSON.stringify(results.at(-1))).toBe(true);
          }
          await expect
            .poll(async () => (await state()).node, {
              timeout: 10000,
              message: JSON.stringify(results.at(-1)),
            })
            .toBe(node + 1);
          const after = await state();
          expect(after.version).toBe(before.version + 1 + Number(!firstTry));
          if (node === 3)
            expect(after.state.route).toBe(profile === "phonetic" ? 1 : 0);
          const sent = actions.slice(actionCount);
          expect(sent).toHaveLength(
            (retry && node === 4 ? 2 : 1) + Number(!firstTry),
          );
          expect(sent[0]).toMatchObject({ kind: "speech" });
          if (selected) expect(sent[0]).toMatchObject({ choiceId: choice });
          else expect(sent[0]).not.toHaveProperty("choiceId");
          if (retry && node === 4) expect(sent[0]).toEqual(sent[1]);
          if (node < 6) {
            await expect(
              page.getByRole("button", {
                name: "Speak your answer",
                exact: true,
              }),
            ).toBeEnabled();
            await expect(page.getByLabel(/Your response/)).toHaveValue("");
            await expect(page.locator(".live-transcript")).toHaveCount(0);
          } else
            await expect(
              page.getByText("CHAPTER COMPLETE", { exact: true }),
            ).toBeVisible();
          const feedback = await page.locator(".play-feedback").innerText();
          Object.assign(results.at(-1)!, {
            advancedTo: after.node,
            feedback,
            guidedSelection: feedback.includes("used your chosen reply"),
          });
        }
        await expect(
          page.getByText("CHAPTER COMPLETE", { exact: true }),
        ).toBeVisible();
        const completed = await state();
        expect(completed.status).toBe("completed");
        await page.reload();
        await expect(
          page.getByText("CHAPTER COMPLETE", { exact: true }),
        ).toBeVisible();
        expect((await state()).version).toBe(completed.version);
        expect(errors).toEqual([]);
        await page.screenshot({
          path: info.outputPath("voice-completed.png"),
          fullPage: true,
          animations: "disabled",
        });
      } finally {
        const database = new DatabaseSync("test-results/e2e.sqlite", {
          readOnly: true,
        });
        const evidence = database
          .prepare(
            "SELECT task,outcome,modality,support FROM attempts WHERE play_id=? AND outcome!='introduced' ORDER BY rowid",
          )
          .all(play);
        database.close();
        await writeFile(
          info.outputPath("speech-results.json"),
          JSON.stringify(
            {
              locale: sample.locale,
              profile,
              synthetic: true,
              evidence,
              results,
            },
            null,
            2,
          ),
        );
        await info.attach("synthetic-speech-results", {
          path: info.outputPath("speech-results.json"),
          contentType: "application/json",
        });
      }
    });

test("fr-FR: a long beginner hesitation automatically sends at 20 seconds and advances once", async ({
  page,
}, info) => {
  test.skip(
    process.env.PLAYTALK_REAL_SPEECH !== "true",
    "Requires real local speech dependencies",
  );
  test.setTimeout(120000);
  const raw = info.outputPath("hesitation.raw.wav"),
    file = info.outputPath("hesitation.wav");
  await execute(
    "/usr/bin/say",
    [
      "-v",
      recordingVoices["fr-FR"],
      "-r",
      "110",
      "--file-format=WAVE",
      "--data-format=LEI16@22050",
      "-o",
      raw,
      "Je cherche ma valise",
    ],
    { timeout: 60000 },
  );
  await execute(
    "/opt/homebrew/bin/ffmpeg",
    [
      "-nostdin",
      "-y",
      "-i",
      raw,
      "-af",
      "adelay=15000,apad=whole_dur=22",
      file,
    ],
    { timeout: 15000 },
  );
  await page.route("**/__test-beginner-audio/long-hesitation.wav", (route) =>
    route.fulfill({ contentType: "audio/wav", path: file }),
  );
  await installAudioInput(page);
  await page.goto("/stories?view=stories");
  await page
    .getByRole("combobox", { name: "Language", exact: true })
    .selectOption("fr-FR");
  await page
    .locator(".story-card")
    .first()
    .locator(".chapter-list button")
    .first()
    .click();
  await page.getByRole("button", { name: "Step into the story" }).click();
  await page.locator('[data-choice-id="model"]').click();
  const actions: object[] = [];
  page.on("request", (r) => {
    if (/\/api\/play\/[^/]+\/action$/.test(r.url()))
      actions.push(r.postDataJSON());
  });
  await page.evaluate(() => {
    (
      window as unknown as { __realVoiceQA: { asset: string } }
    ).__realVoiceQA.asset = "/__test-beginner-audio/long-hesitation.wav";
  });
  const response = page.waitForResponse(
    (r) => r.url().includes("/api/speech/transcribe"),
    { timeout: 95000 },
  );
  try {
    await page
      .getByRole("button", { name: "Speak your answer", exact: true })
      .click();
    await expect(page.locator(".live-transcript")).toContainText(
      "Listening in",
    );
    const recognized = await (await response).json();
    expect(recognized.ok).toBe(true);
    await expect(page.locator(".progress")).toHaveAttribute(
      "aria-label",
      "Chapter progress 14 percent",
      { timeout: 10000 },
    );
    expect(actions).toHaveLength(1);
    expect(actions[0]).toMatchObject({ kind: "speech", choiceId: "model" });
    await expect(
      page.getByRole("button", { name: "Speak your answer", exact: true }),
    ).toBeEnabled();
    await expect(page.getByLabel(/Your response/)).toHaveValue("");
    await info.attach("automatic-send-result", {
      body: JSON.stringify({
        synthetic: true,
        leadingSilenceSeconds: 15,
        result: recognized,
        actions,
      }),
      contentType: "application/json",
    });
  } finally {
    await page.evaluate(() =>
      (
        window as unknown as { __realVoiceQA: { cleanup: () => void } }
      ).__realVoiceQA.cleanup(),
    );
  }
});
