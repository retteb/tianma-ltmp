import { expect, test } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

const pages = [
  "./",
  "./about/",
  "./plots/",
  "./plots/ttz-1/",
  "./methods/",
  "./data/",
  "./species/",
  "./species/sp-001/",
  "./results/",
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
