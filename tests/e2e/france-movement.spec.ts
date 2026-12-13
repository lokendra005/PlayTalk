import { finishFirstWords } from "./france-support";
import { test, expect } from "./fixtures";

for (const key of ["ArrowRight", "d", "D"])
  test(`France: holding ${key} keeps walking instead of waiting for release`, async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1440, height: 1000 });
    await page.goto("/france");
    await page
      .getByRole("button", { name: "Mute narration", exact: true })
      .click();
    await page
      .getByRole("button", { name: "Start Level 1", exact: true })
      .click();
    await finishFirstWords(page);
    await expect(page.getByTestId("france-pilot")).toHaveAttribute(
      "data-step",
      "0",
    );
    const player = page.getByTestId("world-player");
    await expect(player).toHaveAttribute("data-x", "11");
    await expect(player).toHaveAttribute("data-y", "9");
    try {
      await page.keyboard.down(key);
      for (let i = 0; i < 15; i++) {
        await page.waitForTimeout(30);
        await page.keyboard.down(key);
      }
      // Observe while the key is still down, rather than accepting a queued move after release.
      expect(Number(await player.getAttribute("data-x"))).toBeGreaterThan(11);
    } finally {
      await page.keyboard.up(key);
    }
  });
