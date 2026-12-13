import { test, expect } from "./fixtures";
test.use({ authenticated: false });
for (const width of [1600, 1440, 390, 320])
  test(`guest starts without signup at ${width}px and retains journey`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 900 });
    await page.goto("/");
    await expect(
      page.getByRole("heading", { name: /Let’s make this useful/ }),
    ).toBeVisible();
    await expect(page.getByLabel("Password", { exact: true })).toHaveCount(0);
    if (width >= 1440) {
      await expect(
        page.getByRole("button", {
          name: "Build my journey · start free",
          exact: true,
        }),
      ).toBeInViewport();
      await expect(page.getByRole("heading", { level: 1 })).toBeInViewport();
    }
    for (const control of await page.locator("select, .goal-radio").all()) {
      const box = await control.boundingBox();
      expect(box?.height).toBeGreaterThanOrEqual(44);
    }

    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);
    await page
      .getByRole("button", {
        name: "Build my journey · start free",
        exact: true,
      })
      .click();
    await expect(page).toHaveURL(/\/journey$/);
    const id = (await (await page.request.get("/api/session")).json()).data.id;
    await page.reload();
    await expect(
      page.getByRole("heading", { name: /Your first day in France/ }),
    ).toBeVisible();
    expect(
      (await (await page.request.get("/api/session")).json()).data.id,
    ).toBe(id);
    expect(
      (await (await page.request.get("/api/auth/me")).json()).data,
    ).toBeNull();
  });
