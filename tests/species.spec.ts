import { expect, test } from "@playwright/test";
test("species gallery only shows identified taxa and explicit no values", async ({ page }) => {
  await page.goto("./species/");
  await expect(page.locator(".species-app")).toHaveAttribute("data-hydrated", "true");
  await expect(page.locator(".species-card")).toHaveCount(36);
  await expect(page.locator("main")).not.toContainText("完整名录包含36个已鉴定种");
  await expect(page.locator("main")).not.toContainText("小型啮齿类");
  await expect(page.locator(".species-card").first()).toContainText("国家保护等级：否");
  await expect(page.locator(".species-card").first()).toContainText("中国特有种：否");
  await expect(page.locator(".latin").first()).toHaveCSS("font-style", "italic");
  await page.getByLabel("保护等级").selectOption("一级");
  await expect(page.locator(".species-card:visible")).toHaveCount(2);
});
test("species search and plot association work", async ({ page }) => {
  await page.goto("./species/?q=白冠长尾雉");
  await expect(page.locator(".species-card:visible")).toHaveCount(1);
  await page.goto("./species/?plot=TTZ-1");
  await expect(page.locator(".species-card:visible").first()).toContainText("1600");
});
