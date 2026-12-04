import { expect, test } from "@playwright/test";

test("six navigation groups are available", async ({ page }) => {
  await page.goto("./");
  for (const label of ["首页", "平台概况", "海拔样地", "监测内容", "数据探索", "物种快照"]) {
    await expect(page.getByRole("link", { name: label, exact: true }).first()).toBeVisible();
  }
});
