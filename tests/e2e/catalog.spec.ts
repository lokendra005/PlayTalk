import { chooseAnswer } from "./support";
import { test, expect } from "./fixtures";
import { localeIds, languages } from "../../lib/locales";
for (const locale of localeIds)
  test(`${languages[locale].name}: all six story scenes and bilingual reply sets render`, async ({
    page,
  }) => {
    test.setTimeout(60000);
    await page.goto("/stories?view=stories");
    await page
      .getByRole("combobox", { name: "Language", exact: true })
      .selectOption(locale);
    await expect(page.locator(".story-card")).toHaveCount(6);
    for (let index = 0; index < 6; index++) {
      const card = page.locator(".story-card").nth(index);
      await card.locator(".chapter-list button").first().click();
      await expect(
        page.getByRole("button", { name: "Narrate this scene" }),
      ).toBeVisible();
      await page.getByRole("button", { name: "Step into the story" }).click();
      await expect(page.locator(".response-options button")).toHaveCount(3);
      await expect(
        page.getByRole("complementary", { name: "Your character journey" }),
      ).toBeVisible();
      await page.getByRole("button", { name: "Get a hint" }).click();
      await expect(
        page.getByRole("complementary", { name: "Hint" }).locator("p"),
      ).not.toHaveText("");
      await expect(
        page.getByRole("complementary", { name: "Hint" }),
      ).toHaveAttribute("aria-live", "polite");
      await expect(page.locator(".scene-subtitles p")).toHaveAttribute(
        "lang",
        locale,
      );
      for (const reply of await page
        .locator(".response-options button")
        .all()) {
        await expect(reply.locator("strong")).toHaveAttribute("lang", locale);
        await expect(reply.locator("small")).toHaveAttribute("lang", "en");
        expect(
          (await reply.locator("small").innerText()).length,
        ).toBeGreaterThan(2);
      }
      await expect(page.locator(".voxel-setting")).toHaveAttribute(
        "data-art",
        ["airport", "street", "station", "market", "cafe", "community"][index],
      );
      await expect(
        page.locator(".voxel-setting polygon").first(),
      ).toBeVisible();
      const left = await page
          .locator(".actor-left .actor-pose")
          .getAttribute("data-character"),
        right = await page
          .locator(".actor-right .actor-pose")
          .getAttribute("data-character");
      expect(left).not.toBe(right);
      await expect(page.locator(".actor-pose .fr-person")).toHaveCount(2);
      await page
        .locator(".cinematic-stage")
        .screenshot({ path: `test-results/story-${locale}-${index}.png` });
      await page.getByRole("button", { name: "Stories", exact: true }).click();
    }
  });
test("lost committed response retries once and clears the previous selected card", async ({
  page,
}) => {
  await page.goto("/stories?view=stories");
  await page
    .locator(".story-card")
    .first()
    .locator(".chapter-list button")
    .first()
    .click();
  await page.getByRole("button", { name: "Step into the story" }).click();
  await page.locator('[data-choice-id="model"]').click();
  let lose = true;
  await page.route("**/api/play/*/action", async (route) => {
    if (lose) {
      lose = false;
      await route.fetch();
      await route.abort("failed");
    } else await route.continue();
  });
  await page
    .getByRole("button", { name: "Continue without microphone" })
    .click();
  await expect(
    page.getByRole("alert", { name: "PlayTalk error" }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Retry saved request" }).click();
  await expect(page.locator(".progress")).toHaveAttribute(
    "aria-label",
    "Chapter progress 14 percent",
  );
  await expect(
    page.locator(".response-options button[aria-pressed=true]"),
  ).toHaveCount(0);
  await expect(
    page.getByRole("button", { name: "Continue without microphone" }),
  ).toHaveCount(0);
});
test("pausing animation and advancing keeps both new scene actors visible", async ({
  page,
}) => {
  await page.goto("/stories?view=stories");
  await page
    .locator(".story-card")
    .first()
    .locator(".chapter-list button")
    .first()
    .click();
  await page.getByRole("button", { name: "Pause animation" }).click();
  await page.getByRole("button", { name: "Step into the story" }).click();
  await expect(page.locator(".response-options button")).toHaveCount(3);
  const stage = (await page.locator(".cinematic-stage").boundingBox())!;
  for (const selector of [".actor-left", ".actor-right"]) {
    const actor = page.locator(selector);
    await expect(actor).toHaveCSS("transform", "none");
    const box = (await actor.boundingBox())!;
    expect(box.x + box.width / 2).toBeGreaterThan(stage.x);
    expect(box.x + box.width / 2).toBeLessThan(stage.x + stage.width);
  }
  await chooseAnswer(page);
  await expect(page.locator(".progress")).toHaveAttribute(
    "aria-label",
    "Chapter progress 14 percent",
  );
  for (const selector of [".actor-left", ".actor-right"])
    await expect(page.locator(selector)).toHaveCSS("transform", "none");
  await page.setViewportSize({ width: 390, height: 844 });
  await chooseAnswer(page);
  await expect(page.locator(".progress")).toHaveAttribute(
    "aria-label",
    "Chapter progress 29 percent",
  );
  const mobileStage = (await page.locator(".cinematic-stage").boundingBox())!;
  for (const selector of [".actor-left", ".actor-right"]) {
    const actor = page.locator(selector);
    await expect(actor).toHaveCSS("transform", "none");
    const box = (await actor.boundingBox())!;
    expect(box.x + box.width / 2).toBeGreaterThan(mobileStage.x);
    expect(box.x + box.width / 2).toBeLessThan(
      mobileStage.x + mobileStage.width,
    );
  }
  await page.screenshot({
    path: "test-results/paused-mobile-player.png",
    fullPage: true,
  });
});
