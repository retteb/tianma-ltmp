import { expect, test } from "@playwright/test";
const paths = ["/", "/about/", "/methods/", "/results/"];
for (const path of paths) test(`narrative page ${path} has traceable content`, async ({ page }) => {
  await page.goto(path);
  await expect(page).toHaveTitle(/天马/);
  await expect(page.locator("h1")).toHaveCount(1);
  await expect(page.locator("html")).toHaveAttribute("lang", "zh-CN");
  await expect(page.locator("body")).not.toContainText("D:\\DBS");
  await expect(page.locator("main")).toContainText(/数据|监测|调查|研究/);
});
test("home has dated metrics and six monitoring methods", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator(".metric-card")).toHaveCount(4);
  await expect(page.locator(".method-card")).toHaveCount(6);
  await expect(page.locator("main")).toContainText("2025");
});
