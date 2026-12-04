import { expect, test } from "@playwright/test";
test("elevation explorer selects TTZ-4 and offers linked journeys", async ({ page }) => {
  await page.goto("/plots/?plot=TTZ-4");
  await expect(page.locator("#plot-detail h2")).toContainText("TTZ-4");
  await expect(page.getByRole("button", { name: /1293/ }).first()).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByRole("link", { name: "查看监测数据" })).toHaveAttribute("href", "/data/?plot=TTZ-4");
  await expect(page.getByRole("link", { name: "查看关联物种" })).toHaveAttribute("href", "/species/?plot=TTZ-4");
  await expect(page.locator("main")).toContainText("非地理位置图");
});
test("mobile uses explicit profile tabs", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 800 });
  await page.goto("/plots/");
  await page.locator(".plot-explorer").scrollIntoViewIfNeeded();
  await expect(page.locator(".plot-explorer")).toHaveAttribute("data-hydrated", "true");
  await expect(page.getByRole("tab", { name: "海拔剖面", exact: true })).toBeVisible();
  await page.getByRole("tab", { name: "地形示意", exact: true }).click();
  await expect(page.getByRole("tab", { name: "地形示意", exact: true })).toHaveAttribute("aria-selected", "true");
});
