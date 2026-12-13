import { nextFranceMoment } from "./france-support";
import { test, expect, type Page } from "./fixtures";
import { finishFirstWords } from "./france-support";
import { cityProjects } from "../../content/france-city";
import { franceSteps } from "../../content/france";
import { franceRecordingPack } from "../../content/speech";
import { speechAssetId } from "../../lib/recorded-speech";
import { installAudioInput, sendAudio } from "./real-speech-support";

async function begin(page: Page) {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/france");
  await page
    .getByRole("button", { name: "Mute narration", exact: true })
    .click();
  await page
    .getByRole("button", { name: "Start Level 1", exact: true })
    .click();
  await finishFirstWords(page);
}
async function state(page: Page) {
  return (
    await (await page.request.get("/api/france", { maxRetries: 2 })).json()
  ).data;
}
async function chooseProject(page: Page, id: string) {
  await page.getByRole("button", { name: /^City quests \d of 3$/ }).click();
  const names: Record<string, string> = {
    welcome: "Lucie",
    terrace: "Inès",
    garden: "Jeanne",
  };
  await page
    .getByRole("dialog")
    .getByRole("button", { name: `Help ${names[id]}`, exact: true })
    .click();
  await expect(page.getByTestId("france-conversation")).toBeVisible();
  await expect(page.locator(".fr-replies > button")).toHaveCount(2);
}
async function chosenProjectReply(page: Page, choice: string) {
  await page.locator(`.fr-replies [data-choice-id="${choice}"]`).click();
  await page
    .getByRole("button", { name: "Continue with chosen reply", exact: true })
    .click();
  await expect(page.getByTestId("city-project-task")).toHaveAttribute(
    "data-stage",
    "1",
  );
}
async function finishPhysicalProject(page: Page, id: string, choice: string) {
  await page
    .getByRole("button", { name: "Collect project materials", exact: true })
    .focus();
  await page.keyboard.press("Enter");
  await expect(page.getByTestId("city-project-task")).toHaveAttribute(
    "data-stage",
    "2",
  );
  await expect(page.getByTestId("carried-city-material")).toBeVisible();
  await page
    .getByRole("button", { name: "Place my city upgrade", exact: true })
    .click();
  await expect(page.getByTestId("city-project-task")).toHaveAttribute(
    "data-stage",
    "3",
  );
  await expect(page.locator(`[data-built-project="${id}"]`)).toHaveAttribute(
    "data-city-choice",
    choice,
  );
  await expect(page.getByTestId("carried-city-material")).toHaveCount(0);
}
async function advanceStory(page: Page, target: number) {
  let p = await state(page);
  if (p.activeProject)
    await page
      .getByRole("button", { name: "Continue my story", exact: true })
      .click();
  p = await state(page);
  if (p.step < target) {
    const preview = page.locator(".fr-quest-preview .fr-button");
    await page.getByTestId("france-conversation").or(preview).first().waitFor();
    if (await preview.isVisible()) await preview.click();
  }
  while (p.step < target) {
    if (p.step === 6)
      await page
        .getByRole("button", { name: "Show reply ideas", exact: true })
        .click();
    await page.locator('.fr-replies [data-choice-id="model"]').click();
    await page
      .getByRole("button", { name: "Continue with chosen reply", exact: true })
      .click();
    await expect(page.getByTestId("france-pilot")).toHaveAttribute(
      "data-step",
      String(p.step + 1),
    );
    await nextFranceMoment(page);
    p = await state(page);
  }
}
for (const route of ["welcome-first", "terrace-first"] as const)
  test(`City: ${route} creates a different neighbourhood with remembered choices`, async ({
    page,
  }, info) => {
    test.setTimeout(90000);
    const errors: string[] = [];
    page.on("pageerror", (e) => errors.push(e.message));
    await page.setViewportSize({ width: 1440, height: 1000 });
    await begin(page);
    const first = route === "welcome-first" ? "welcome" : "terrace";
    const order =
      first === "welcome"
        ? ["welcome", "terrace", "garden"]
        : ["terrace", "welcome", "garden"];
    const choices =
      route === "welcome-first"
        ? { welcome: "green", terrace: "flowers", garden: "bench" }
        : { welcome: "blue", terrace: "table", garden: "lamp" };
    for (const id of order) {
      const project = cityProjects.find((p) => p.id === id)!;
      await advanceStory(
        page,
        Math.max((await state(page)).step, project.unlockStep),
      );
      await chooseProject(page, id);
      await chosenProjectReply(page, choices[id as keyof typeof choices]);
      const step = (await state(page)).step;
      await page
        .getByRole("button", { name: "Collect my materials", exact: true })
        .click();
      await expect(page.getByTestId("city-project-task")).toHaveAttribute(
        "data-stage",
        "2",
      );
      await page.reload();
      await expect(page.getByTestId("city-project-task")).toHaveAttribute(
        "data-stage",
        "2",
      );
      await expect(page.getByTestId("carried-city-material")).toBeVisible();
      await page
        .getByRole("button", { name: "Place city upgrade", exact: true })
        .focus();
      await page.keyboard.press("Enter");
      await expect(page.getByTestId("city-project-task")).toHaveAttribute(
        "data-stage",
        "3",
      );
      await expect(
        page.locator(`[data-built-project="${id}"]`),
      ).toHaveAttribute(
        "data-city-choice",
        choices[id as keyof typeof choices],
      );
      expect((await state(page)).step).toBe(step);
      await page
        .getByRole("button", { name: "Continue my story", exact: true })
        .click();
      if (id === "welcome" && step < 2)
        await expect(page.locator(".fr-dialogue-line")).toContainText(
          "panneau vert",
        );
    }
    const p = await state(page);
    expect(p.projectOrder).toEqual(order);
    await page.reload();
    await expect(page.locator("[data-built-project]")).toHaveCount(3);
    await advanceStory(page, 7);
    await expect(
      page.locator('svg.fr-world [data-character="ines"]'),
    ).toHaveCount(1);
    await expect(page.locator(".fr-ending")).toContainText(
      "3/3 places carry your choices",
    );
    await page
      .getByRole("button", { name: "Revisit my phrases", exact: true })
      .click();
    await expect(page.locator(".fr-city-journal article")).toHaveCount(3);
    await expect(page.locator(".fr-journal-items article")).toHaveCount(10);
    await page
      .getByRole("button", { name: "Close journal or help", exact: true })
      .click();
    await page.screenshot({
      path: info.outputPath(`city-${route}.png`),
      fullPage: true,
    });
    expect(errors).toEqual([]);
  });

test("City: a lost build response retries once and preserves its branch in a second tab", async ({
  page,
  context,
}) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await begin(page);
  await chooseProject(page, "welcome");
  await chosenProjectReply(page, "blue");
  await page
    .getByRole("button", { name: "Collect my materials", exact: true })
    .click();
  await expect(page.getByTestId("city-project-task")).toHaveAttribute(
    "data-stage",
    "2",
  );
  let lost = false;
  const bodies: unknown[] = [];
  await page.route("**/api/france/action", async (route) => {
    const body = route.request().postDataJSON();
    if (body.kind === "build") {
      bodies.push(body);
      if (!lost) {
        lost = true;
        await route.fetch();
        await route.abort("failed");
        return;
      }
    }
    await route.continue();
  });
  await page
    .getByRole("button", { name: "Place my city upgrade", exact: true })
    .click();
  await expect(page.locator(".fr-error")).toBeVisible();
  await page
    .getByRole("button", { name: "Retry saved action", exact: true })
    .click();
  await expect(page.locator('[data-built-project="welcome"]')).toHaveAttribute(
    "data-city-choice",
    "blue",
  );
  expect(bodies[0]).toEqual(bodies[1]);
  const other = await context.newPage();
  await other.goto("/france");
  await expect(other.getByTestId("city-project-task")).toHaveAttribute(
    "data-stage",
    "3",
  );
  expect((await state(other)).projectOrder).toEqual(["welcome"]);
  expect((await state(other)).evidence).toContainEqual({
    outcome: "recognition",
    count: 4,
  });
  await other.close();
});

test("City: real voice chooses the branch, guarded meanings survive, and Magpie memory playback stays synchronized", async ({
  page,
}, info) => {
  test.skip(
    process.env.PLAYTALK_REAL_SPEECH !== "true",
    "Requires local speech models and recorded voices",
  );
  test.setTimeout(150000);
  await page.addInitScript(() =>
    localStorage.setItem("france-voice-consent", "yes"),
  );
  await installAudioInput(page);
  await page.setViewportSize({ width: 1440, height: 1000 });
  await begin(page);
  await chooseProject(page, "welcome");
  await page.locator('.fr-replies [data-choice-id="blue"]').click();
  const wrong = await speechAssetId("fr-FR", franceSteps[5].response);
  const before = await state(page);
  const rejected = await sendAudio(
    page,
    `/audio/${franceRecordingPack}/${wrong}.wav`,
  );
  expect(rejected.ok).toBe(true);
  await expect
    .poll(async () => (await state(page)).version)
    .toBeGreaterThan(before.version);
  expect((await state(page)).projects.welcome.stage).toBe(0);
  const choice = cityProjects[0].choices[1],
    id = await speechAssetId("fr-FR", choice.text);
  const accepted = await sendAudio(
    page,
    `/audio/${franceRecordingPack}/${id}.wav`,
  );
  expect(accepted.ok, JSON.stringify(accepted)).toBe(true);
  await expect(page.getByTestId("city-project-task")).toHaveAttribute(
    "data-stage",
    "1",
  );
  expect((await state(page)).projects.welcome.choiceId).toBe("green");
  await finishPhysicalProject(page, "welcome", "green");
  await page
    .getByRole("button", { name: "Continue my story", exact: true })
    .click();
  await expect(page.locator(".fr-dialogue-line")).toContainText(
    "Merci pour le panneau vert",
  );
  await page
    .getByRole("button", { name: "Enable narration", exact: true })
    .click();
  const audio = page.waitForResponse(
    (r) =>
      r.url().includes(`/audio/${franceRecordingPack}/`) &&
      r.url().endsWith(".wav"),
  );
  await page
    .getByRole("button", { name: "Listen to the character", exact: true })
    .click();
  expect((await audio).ok()).toBe(true);
  await expect(page.getByTestId("character-bubble")).toHaveAttribute(
    "data-speaking",
    "true",
  );
  await expect(page.locator('[data-character="lucie"] .fr-person')).toHaveClass(
    /is-speaking/,
  );
  await expect(page.getByTestId("character-bubble")).toContainText(
    "panneau vert",
  );
  await page.screenshot({
    path: info.outputPath("city-voice-memory.png"),
    fullPage: true,
  });
  await expect(page.getByTestId("character-bubble")).toHaveAttribute(
    "data-speaking",
    "false",
    { timeout: 15000 },
  );
});

for (const width of [390, 320])
  test(`City: ${width}px quests and project actions stay usable`, async ({
    page,
  }, info) => {
    await page.setViewportSize({ width, height: 900 });
    await begin(page);
    await chooseProject(page, "welcome");
    await chosenProjectReply(page, "green");
    await finishPhysicalProject(page, "welcome", "green");
    await page
      .getByRole("button", { name: "Meet another neighbour", exact: true })
      .click();
    await expect(page.getByRole("dialog")).toBeVisible();
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth + 1,
      ),
    ).toBe(true);
    await page.screenshot({
      path: info.outputPath(`city-${width}.png`),
      fullPage: true,
    });
  });
