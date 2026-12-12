import { expect, test } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

const pages = [
  "./",
  "./plots/ttz-1/",
  "./data/",
  "./data/?topic=species&group=bryophytes",
  "./species/",
  "./media/",
  "./species/sp-001/",
];

for (const path of pages) {
  test(`WCAG AA scan ${path}`, async ({ page }) => {
    await page.goto(path);
    const result = await new AxeBuilder({ page })
      .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
      .analyze();
    expect(result.violations).toEqual([]);
  });
}

test("WCAG AA scan species elevation selection at mobile width", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("./data/?topic=species&group=bryophytes&taxa=bryophytes%3AAnoectangium%20thomsonii");
  await expect(page.locator(".species-elevation-summary tbody tr")).toHaveCount(1);
  const result = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
    .analyze();
  expect(result.violations).toEqual([]);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
});
