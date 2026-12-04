import { expect, test } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
for (const path of ["./", "./about/", "./plots/", "./data/", "./species/"]) test(`WCAG AA scan ${path}`, async ({ page }) => {
  await page.goto(path);
  const result = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze();
  expect(result.violations).toEqual([]);
});
