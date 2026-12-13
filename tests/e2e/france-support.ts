import { expect, type Page } from "@playwright/test";
import { franceBasics } from "../../content/france";

export async function openFranceStory(page: Page) {
  await page.getByRole("link", { name: /Visit France/ }).click();
  await page
    .getByRole("link", { name: "Begin The Lantern Promise", exact: true })
    .click();
}

export async function nextFranceMoment(page: Page) {
  await page.locator(".fr-moment .fr-button").click();
  const decision = page.getByTestId("story-decision");
  await decision
    .or(page.getByTestId("france-conversation"))
    .or(page.locator(".fr-ending"))
    .first()
    .waitFor({ state: "visible" });
  if (await decision.isVisible()) {
    await decision.locator(".fr-decision-path").first().click();
    await expect(decision).toHaveCount(0);
  }
}

export async function finishFirstWords(page: Page) {
  for (const [i, word] of franceBasics.entries()) {
    await page.getByRole("button", { name: "I’m ready", exact: true }).click();
    await page
      .locator(".fr-meaning-options")
      .getByRole("button", { name: word.responseEn, exact: true })
      .click();
    await page
      .getByRole("button", { name: "Continue with chosen reply", exact: true })
      .click();
    await expect(page.getByTestId("france-pilot")).toHaveAttribute(
      "data-basics",
      String(i + 1),
    );
  }
  await page
    .getByRole("button", { name: "Enter France · Level 2", exact: true })
    .click();
  await expect(page.getByTestId("france-pilot")).toHaveAttribute(
    "data-entered",
    "true",
  );
}
