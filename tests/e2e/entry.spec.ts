import { openFranceStory } from "./france-support";
import { test, expect } from "./fixtures";
import { chooseAnswer } from "./support";
import { finishFirstWords } from "./france-support";

for (const width of [1440, 390])
  test(`Entry: ${width}px retired and unknown screen links always use the current story UI`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 900 });
    for (const view of ["home", "onboard", "unknown"]) {
      await page.goto(`/stories?view=${view}`);
      await expect(
        page.getByRole("heading", { name: "Pick your next chapter." }),
      ).toBeVisible();
      await expect(page).toHaveURL(/\/stories\?view=stories$/);
      await expect(page.locator(".story-app .library")).toBeVisible();
      await expect(page.locator(".hero")).toHaveCount(0);
      await expect(
        page.getByRole("button", { name: "Start your first story" }),
      ).toHaveCount(0);
    }
    await page
      .locator(".story-card")
      .first()
      .locator(".chapter-list button")
      .first()
      .click();
    await expect(
      page.getByRole("button", { name: "Step into the story", exact: true }),
    ).toBeVisible();
    const play = new URL(page.url()).searchParams.get("play");
    await page.goto(`/stories?view=home&play=${play}`);
    await expect(page.locator(".story-app .voxel-setting")).toBeVisible();
    await expect(page.locator(".hero")).toHaveCount(0);
  });

for (const width of [1440, 768, 390, 320])
  test(`Entry: ${width}px starts with countries and the new beginner journey`, async ({
    page,
  }, info) => {
    await page.setViewportSize({ width, height: 1000 });
    await page.goto("/");
    await expect(
      page.getByRole("heading", { name: "Where will your story begin?" }),
    ).toBeVisible();
    await expect(
      page.getByRole("link", { name: /Visit France/ }),
    ).toBeVisible();
    await expect(page.locator(".wh-country-later")).toHaveCount(3);
    await expect(
      page.getByRole("button", { name: "Start your first story" }),
    ).toHaveCount(0);
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);
    await page
      .getByRole("button", { name: "Pause world preview", exact: true })
      .click();
    await expect(page.locator(".wh-island .fr-world")).toHaveClass(
      /fr-motion-paused/,
    );
    await page.screenshot({
      path: info.outputPath(`new-entry-${width}.png`),
      fullPage: true,
    });
    await openFranceStory(page);
    await expect(page).toHaveURL(/\/france$/);
    await page
      .getByRole("button", { name: "Mute narration", exact: true })
      .click();
    await expect(
      page.getByRole("button", { name: "Start Level 1", exact: true }),
    ).toBeVisible();
    await page
      .getByRole("button", { name: "I’m visiting", exact: true })
      .click();
    await page
      .getByRole("button", { name: "Start Level 1", exact: true })
      .click();
    await expect(
      page.getByRole("heading", { name: "One word opens a door", exact: true }),
    ).toBeVisible();
    await expect(page.locator("svg.fr-world")).toHaveCount(0);
    await finishFirstWords(page);
    await expect(
      page.getByRole("button", { name: "City quests 0 of 3", exact: true }),
    ).toBeVisible();
    await page
      .getByRole("link", { name: "PlayTalk home", exact: true })
      .click();
    await expect(
      page.getByRole("heading", { name: "Where will your story begin?" }),
    ).toBeVisible();
    await openFranceStory(page);
    await expect(page.getByTestId("france-pilot")).toHaveAttribute(
      "data-entered",
      "true",
    );
    expect(
      (await (await page.request.get("/api/france")).json()).data.basics,
    ).toBe(3);
  });

test("Entry: an earlier play link opens the new front door and preserves an explicit way back to its save", async ({
  page,
}) => {
  await page.goto("/stories?view=stories");
  await page
    .locator(".story-card")
    .first()
    .locator(".chapter-list button")
    .first()
    .click();
  await page
    .getByRole("button", { name: "Step into the story", exact: true })
    .click();
  await chooseAnswer(page, "model");
  const url = new URL(page.url()),
    id = url.searchParams.get("play")!;
  const before = (await (await page.request.get(`/api/play/${id}`)).json())
    .data;
  await page.goto(`/?view=play&play=${id}`);
  await expect(
    page.getByRole("heading", { name: "Where will your story begin?" }),
  ).toBeVisible();
  await expect(page.locator(".dialogue-panel")).toHaveCount(0);
  expect(
    (await (await page.request.get(`/api/play/${id}`)).json()).data,
  ).toMatchObject({
    id: before.id,
    node: before.node,
    version: before.version,
    status: before.status,
  });
  await page
    .getByRole("link", { name: "Continue that story ↗", exact: true })
    .click();
  await expect(page).toHaveURL(new RegExp(`/stories\\?view=play&play=${id}$`));
  await expect(page.locator(".dialogue-panel")).toBeVisible();
  await page.getByRole("link", { name: "PlayTalk home", exact: true }).click();
  await expect(
    page.getByRole("heading", { name: "Where will your story begin?" }),
  ).toBeVisible();
});
