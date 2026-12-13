import { test, expect } from "./fixtures";
import { chooseAnswer } from "./support";
import { localeIds } from "../../lib/locales";
import { stories } from "../../content/catalog";
import { storyWorlds } from "../../content/story-world";

for (const locale of localeIds)
  for (const story of stories) {
    test(`${locale} ${story.id}: three walkable levels, language quests build the world and survive reload`, async ({
      page,
    }) => {
      test.setTimeout(120000);
      if (locale === "ja-JP")
        await page.setViewportSize({ width: 390, height: 844 });
      await page.emulateMedia({ reducedMotion: "reduce" });
      await page.goto(
        `/stories?edition=${encodeURIComponent(`${story.id}:c1:${locale}`)}`,
      );
      await expect(
        page.getByRole("heading", {
          name: "A few words before you go.",
          exact: true,
        }),
      ).toBeVisible();
      // Disable automatic narration; language matching is exercised by separate speech tests.
      const narration = page.getByRole("button", {
        name: "Narrated story on",
        exact: true,
      });
      if (await narration.isVisible()) await narration.click();
      for (let chapter = 1; chapter <= 3; chapter++) {
        const map = page.getByRole("group", {
          name: "Walkable story world",
          exact: true,
        });
        await expect(map).toBeVisible();
        await expect(
          page.getByText(storyWorlds[story.id].project, { exact: true }),
        ).toBeVisible();
        await expect(map).toHaveAttribute("data-earned", "0");
        await expect(map.locator('[data-quest-state="active"]')).toHaveCount(1);
        await page
          .getByRole("button", { name: "Walk east", exact: true })
          .click();
        await expect(map).toHaveAttribute("data-player-x", "15");
        await map.focus();
        await page.keyboard.press("ArrowLeft");
        await expect(map).toHaveAttribute("data-player-x", "14");
        await page
          .getByRole("button", { name: "Pause animation", exact: true })
          .click();
        await page
          .getByRole("button", { name: "Go to quest", exact: true })
          .click();
        await expect(
          page.getByRole("button", { name: /^Talk to / }),
        ).toBeVisible();
        await expect(map).toHaveAttribute("data-player-x", "8");
        await page
          .getByRole("button", { name: "Resume animation", exact: true })
          .click();
        if (chapter === 1)
          await page.locator(".cinematic-stage").screenshot({
            path: test.info().outputPath(`world-${story.id}-${locale}.png`),
          });
        await page
          .getByRole("button", { name: "Step into the story", exact: true })
          .click();
        for (let node = 0; node < 7; node++) {
          await chooseAnswer(page, node === 3 ? "0" : "model");
          await expect(map).toHaveAttribute("data-earned", String(node + 1));
          await expect(map.locator('[data-quest-state="built"]')).toHaveCount(
            node + 1,
          );
        }
        await expect(
          page.getByText("CHAPTER COMPLETE", { exact: true }),
        ).toBeVisible();
        await page.reload();
        await expect(map).toHaveAttribute("data-earned", "7");
        await expect(
          page.getByRole("button", { name: "Go to quest", exact: true }),
        ).toHaveCount(0);
        if (locale === "ja-JP")
          expect(
            await page.evaluate(
              () => document.documentElement.scrollWidth <= innerWidth,
            ),
          ).toBe(true);
        if (chapter < 3) {
          await page
            .getByRole("button", { name: "Continue the story", exact: true })
            .click();
          await expect(
            page.getByRole("heading", {
              name: "A few words before you go.",
              exact: true,
            }),
          ).toBeVisible();
        }
      }
    });
  }
