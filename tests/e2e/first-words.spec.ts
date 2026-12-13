import { test, expect } from "./fixtures";
import { finishFirstWords } from "./france-support";

for (const width of [1440, 1280, 1024, 768, 390, 320])
  test(`First words: ${width}px beginner journey before the town`, async ({
    page,
  }, info) => {
    await page.setViewportSize({ width, height: width === 1280 ? 720 : 900 });
    await page.goto("/france");
    await page.getByRole("button", { name: "Mute narration" }).click();
    await expect(page.locator("svg.fr-world")).toHaveCount(0);
    await page
      .getByRole("button", { name: "Start Level 1", exact: true })
      .click();
    await expect(page.getByTestId("first-words")).toContainText(
      "One word opens a door",
    );
    await page.screenshot({
      path: info.outputPath(`first-word-${width}.png`),
      fullPage: true,
    });
    const button = page.getByRole("button", { name: "I’m ready", exact: true });
    await button.click();
    await page
      .locator(".fr-meaning-options")
      .getByRole("button", { name: "Goodbye!", exact: true })
      .click();
    await expect(page.getByTestId("france-pilot")).toHaveAttribute(
      "data-basics",
      "0",
    );
    await expect(
      page.getByRole("button", { name: "Speak your answer", exact: true }),
    ).toHaveCount(0);
    await page
      .locator(".fr-meaning-options")
      .getByRole("button", { name: "Hello!", exact: true })
      .click();
    await expect(page.locator(".fr-replies > button")).toHaveCount(1);
    await expect(page.locator(".fr-explore-notice")).toHaveCount(0);
    await page.getByRole("button", { name: "Give me a hint" }).click();
    await expect(page.getByRole("note")).toContainText("bon · jour");
    await page.screenshot({
      path: info.outputPath(`first-speak-${width}.png`),
      fullPage: true,
    });
    await expect(
      page.getByRole("button", { name: "Speak your answer", exact: true }),
    ).toBeVisible();
    await expect(page.getByTestId("france-pilot")).toHaveAttribute(
      "data-basics",
      "0",
    );
    await page.reload();
    await expect(page.getByTestId("france-pilot")).toHaveAttribute(
      "data-basics",
      "0",
    );
    await finishFirstWords(page);
    await expect(
      page.getByRole("button", { name: "My journal 3", exact: true }),
    ).toBeVisible();
    await expect(
      page.getByRole("button", { name: "Go to Tram stop", exact: true }),
    ).toBeDisabled();
    await expect(
      page.getByRole("button", { name: "Meet Lucie", exact: true }),
    ).toBeVisible();
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth + 1,
      ),
    ).toBe(true);
    await expect(page.getByTestId("france-pilot")).toHaveAttribute(
      "data-step",
      "0",
    );
    expect(
      (await (await page.request.get("/api/france")).json()).data.evidence,
    ).toContainEqual({ outcome: "recognition", count: 3 });
  });
