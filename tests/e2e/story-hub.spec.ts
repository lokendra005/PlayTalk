import { test, expect } from "./fixtures";
for (const [locale, title] of [
  ["fr-FR", "French"],
  ["de-DE", "German"],
  ["es-ES", "Spanish"],
  ["ja-JP", "Japanese"],
])
  test(`Stories: ${title} genres open a real chapter in the unified block-world player`, async ({
    page,
  }, info) => {
    await page.goto("/");
    await expect(
      page.getByRole("link", { name: /Original story/ }),
    ).toHaveCount(0);
    await page
      .getByLabel("Story language", { exact: true })
      .selectOption(locale);
    await page.getByRole("button", { name: "Mystery", exact: true }).click();
    await expect(page.locator(".wh-story-card")).toHaveCount(2);
    await page
      .getByRole("link", { name: "Begin The Midnight Letter", exact: true })
      .click();
    await expect(
      page.getByRole("heading", {
        name: "A few words before you go.",
        exact: true,
      }),
    ).toBeVisible();
    await expect(page.locator(".story-app")).toBeVisible();
    await expect(page.locator(".voxel-setting")).toHaveAttribute(
      "data-art",
      "street",
    );
    await expect(page.locator(".actor-pose .fr-person")).toHaveCount(2);
    const id = new URL(page.url()).searchParams.get("play");
    expect(
      (await (await page.request.get(`/api/play/${id}`)).json()).data.locale,
    ).toBe(locale);
    await page
      .getByRole("button", { name: "Step into the story", exact: true })
      .click();
    await expect(
      page.getByRole("button", { name: "Speak your answer", exact: true }),
    ).toBeVisible();
    await page.screenshot({
      path: info.outputPath(`unified-story-${locale}.png`),
      fullPage: true,
    });
    await page.reload();
    await expect(page.locator(".voxel-setting")).toBeVisible();
  });
test("Stories: all genres and story numbers stay available at a narrow viewport", async ({
  page,
}, info) => {
  await page.setViewportSize({ width: 320, height: 900 });
  await page.goto("/");
  await expect(page.locator(".wh-story-card")).toHaveCount(7);
  await page
    .getByRole("button", { name: "Everyday life & comedy", exact: true })
    .click();
  await expect(page.locator(".wh-story-card")).toHaveCount(2);
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
  await page.getByRole("button", { name: "All genres", exact: true }).click();
  await expect(
    page.getByRole("link", { name: "Begin The Lantern Promise", exact: true }),
  ).toBeVisible();
  await page.screenshot({
    path: info.outputPath("unified-hub-mobile.png"),
    fullPage: true,
  });
});

test("France: story choices lead into real city projects and preserve the main journey", async ({
  page,
}, info) => {
  const { finishFirstWords, nextFranceMoment } =
    await import("./france-support");
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/france");
  await page
    .getByRole("button", { name: "Mute narration", exact: true })
    .click();
  await page
    .getByRole("button", { name: "Start Level 1", exact: true })
    .click();
  await finishFirstWords(page);
  await expect(page.getByTestId("festival-lanterns")).toHaveAttribute(
    "data-lit",
    "false",
  );
  await page.getByRole("button", { name: "Meet Lucie", exact: true }).click();
  async function reply() {
    await page.locator('.fr-replies [data-choice-id="model"]').click();
    await page
      .getByRole("button", { name: "Continue with chosen reply", exact: true })
      .click();
  }
  await reply();
  await nextFranceMoment(page);
  await reply();
  await page.locator(".fr-moment .fr-button").click();
  await expect(page.getByTestId("story-decision")).toHaveAttribute(
    "data-decision",
    "first-lead",
  );
  await page.locator('[data-path="welcome"]').click();
  async function build(choice: string) {
    await page.locator(`.fr-replies [data-choice-id="${choice}"]`).click();
    await page
      .getByRole("button", { name: "Continue with chosen reply", exact: true })
      .click();
    await page
      .getByRole("button", { name: "Collect my materials", exact: true })
      .click();
    await expect(page.getByTestId("city-project-task")).toHaveAttribute(
      "data-stage",
      "2",
    );
    await page
      .getByRole("button", { name: "Place my city upgrade", exact: true })
      .click();
    await expect(page.getByTestId("city-project-task")).toHaveAttribute(
      "data-stage",
      "3",
    );
    await page
      .getByRole("button", { name: "Continue my story", exact: true })
      .click();
  }
  await build("green");
  await expect(page.locator(".fr-dialogue-line")).toContainText("Lucie");
  for (let i = 2; i < 5; i++) {
    await reply();
    await nextFranceMoment(page);
  }
  await reply();
  await page.locator(".fr-moment .fr-button").click();
  await expect(page.getByTestId("story-decision")).toHaveAttribute(
    "data-decision",
    "homecoming",
  );
  await page.screenshot({
    path: info.outputPath("story-choice.png"),
    fullPage: true,
  });
  await page.locator('[data-path="garden"]').click();
  await build("lamp");
  await page.reload();
  await page.getByRole("button", { name: "Meet Noé", exact: true }).click();
  await page
    .getByRole("button", { name: "Show reply ideas", exact: true })
    .click();
  await reply();
  await nextFranceMoment(page);
  await expect(page.locator(".fr-ending")).toBeVisible();
  await expect(page.getByTestId("festival-lanterns")).toHaveAttribute(
    "data-lit",
    "true",
  );
  const p = (await (await page.request.get("/api/france")).json()).data;
  expect(p.storyChoices).toEqual({
    "first-lead": "welcome",
    homecoming: "garden",
  });
  expect(p.projects.welcome.stage).toBe(3);
  expect(p.projects.garden.stage).toBe(3);
  expect(p.completed).toBe(true);
});
