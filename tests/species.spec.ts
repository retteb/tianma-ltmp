import { expect, test } from "@playwright/test";
test("species gallery separates identified taxa and filters national grade", async ({ page }) => {
  await page.goto("/species/");
  await expect(page.locator(".species-app")).toHaveAttribute("data-hydrated", "true");
  await expect(page.locator(".species-card")).toHaveCount(37);
  await expect(page.locator("main")).toContainText("36个已鉴定种");
  await expect(page.locator("main")).toContainText("小型啮齿类");
  await expect(page.locator(".latin").first()).toHaveCSS("font-style", "italic");
  await page.getByLabel("保护等级").selectOption("一级");
  await expect(page.locator(".species-card:visible")).toHaveCount(2);
});
test("species search and plot association work", async ({ page }) => {
  await page.goto("/species/?plot=TTZ-10");
  await expect(page.locator(".species-app")).toHaveAttribute("data-hydrated", "true");
  await expect(page.locator(".species-card:visible").first()).toBeVisible();
  await page.getByLabel("搜索物种").fill("白冠长尾雉");
  await expect(page.locator(".species-card:visible")).toHaveCount(1);
});
