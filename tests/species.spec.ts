import { expect, test } from "@playwright/test";

test("species gallery only shows identified taxa and explicit no values", async ({ page }) => {
  await page.goto("./#species");
  await expect(page.locator(".species-app")).toHaveAttribute("data-hydrated", "true");
  await expect(page.locator(".species-card")).toHaveCount(36);
  await expect(page.locator(".species-count")).toContainText("36 / 36");
  await expect(page.locator("main")).not.toContainText("完整名录包含36个已鉴定种");
  await expect(page.locator("main")).not.toContainText("小型啮齿类");
  await expect(page.locator(".species-card").first()).toContainText("国家保护等级：否");
  await expect(page.locator(".species-card").first()).toContainText("中国特有种：否");
  await expect(page.locator(".latin").first()).toHaveCSS("font-style", "italic");
  await page.getByLabel("保护等级").selectOption("一级");
  await expect(page.locator(".species-card:visible")).toHaveCount(2);
  await expect(page.locator(".species-count")).toContainText("2 / 36");
  await page.getByRole("button", { name: "重置筛选" }).click();
  await expect(page.locator(".species-card:visible")).toHaveCount(36);
  await expect(page.locator(".species-count")).toContainText("36 / 36");
});

test("species search, plot association, and detail navigation work", async ({ page }) => {
  await page.goto("./?q=白冠长尾雉#species");
  await expect(page.locator(".species-card:visible")).toHaveCount(1);
  await page.goto("./?species_plot=TTZ-1#species");
  await expect(page.locator(".species-card:visible").first()).toContainText("1600");
  await page.goto("./species/sp-001/");
  await expect(page.locator(".breadcrumb")).toContainText("返回物种快照");
  await expect(page.locator(".elevation-chip").first()).toContainText("m");
  await expect(page.locator(".entity-pager")).toContainText("下一物种");
});
