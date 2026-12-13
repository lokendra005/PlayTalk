import type { Page } from "@playwright/test";
export async function chooseAnswer(page: Page, id = "model") {
  await page
    .locator(`.response-options button[data-choice-id="${id}"]`)
    .click();
  await page
    .getByRole("button", { name: "Continue without microphone" })
    .click();
}

export async function typeAnswer(page: Page, value: string) {
  const editor = page.locator(".typed-reply");
  if (
    !(await editor.evaluate((element) => (element as HTMLDetailsElement).open))
  )
    await editor.locator("summary").click();
  await page.getByLabel(/Your response/).fill(value);
}
