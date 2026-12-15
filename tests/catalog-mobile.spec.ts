import { expect, test } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

for (const width of [360, 390, 430]) {
  test(`手机名录无需横滑 · ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 844 });
    await page.goto("./species/");
    await expect(page.locator(".species-catalog")).toHaveAttribute("data-hydrated", "true");
    for (const name of ["木本植物", "草本植物", "苔藓植物", "鸟类", "兽类"]) {
      const tab = page.getByRole("tab", { name, exact: true });
      await tab.click();
      await expect(tab).toHaveAttribute("aria-selected", "true");
      for (const selector of [".catalog-tabs", ".catalog-browser .table-scroll"]) {
        expect(await page.locator(selector).evaluate(el => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(1);
      }
      const row = page.locator(".catalog-table tbody tr").first();
      await expect(row.locator("i")).toBeVisible();
      await expect(row.getByRole("cell")).toHaveCount(6);
      expect(await page.locator(".catalog-table td").evaluateAll(cells =>
        cells.every(cell => cell.scrollWidth <= cell.clientWidth + 1),
      )).toBe(true);
    }
  });
}

test("手机名录支持键盘打开匹配物种，切换横屏后海拔图仍完整可见", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 800 });
  await page.goto("./species/");
  await expect(page.locator(".species-catalog")).toHaveAttribute("data-hydrated", "true");
  await page.getByLabel("搜索名录").fill("台湾松");
  const scan = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze();
  expect(scan.violations).toEqual([]);
  await page.getByRole("link", { name: "查看海拔记录（台湾松）" }).press("Enter");
  const chart = page.locator(".species-chart-scroll");
  await expect(chart.locator("canvas")).toBeVisible();
  for (const [width, height] of [[360, 800], [800, 360], [390, 844]]) {
    await page.setViewportSize({ width, height });
    await expect.poll(() => chart.evaluate(el => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(1);
    await expect(chart.getByRole("img")).toHaveAccessibleName(/台湾松/);
  }
});
