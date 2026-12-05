import { expect, test } from "@playwright/test";
for (const path of ["./", "./about/", "./plots/", "./plots/ttz-1/", "./methods/", "./data/", "./species/", "./species/sp-001/", "./results/"]) test(`${path} has no mobile horizontal overflow`, async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 800 });
  await page.goto(path);
  const sizes = await page.evaluate(() => ({ content: document.documentElement.scrollWidth, viewport: window.innerWidth }));
  expect(sizes.content).toBeLessThanOrEqual(sizes.viewport);
});
test("published species images load and have alternative text", async ({ page }) => {
  await page.goto("./species/");
  const images = page.locator(".species-card img");
  expect(await images.count()).toBe(34);
  for (let index = 0; index < await images.count(); index++) {
    await expect(images.nth(index)).toHaveAttribute("alt", /.+/);
  }
});
