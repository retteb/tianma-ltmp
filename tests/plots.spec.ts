import { expect, test } from "@playwright/test";

test("fixed plot network on about uses a public map and selects plots", async ({ page }) => {
  await page.goto("./about/?plot=TTZ-4#plot-network");
  await expect(page.locator("#plot-detail h2")).toContainText("TTZ-4");
  await expect(page.locator(".public-map")).toBeVisible();
  await expect(page.locator(".plot-map-selector button")).toHaveCount(10);
  await page.locator(".plot-map-selector button").filter({ hasText: "TTZ-3" }).click();
  await expect(page.locator("#plot-detail h2")).toContainText("TTZ-3");
  await expect(page.locator(".plot-explorer")).toHaveAttribute("data-hydrated", "true");
  await expect(page.locator(".public-map")).toHaveAttribute("data-map-ready", "true");
  await expect(page.locator(".plot-map")).toContainText("OpenStreetMap");
});

test("public map tile failure shows the report terrain map fallback", async ({ page }) => {
  await page.route("**/tile.openstreetmap.org/**", route => route.abort());
  await page.goto("./about/#plot-network");
  await page.locator(".plot-explorer").scrollIntoViewIfNeeded();
  await expect(page.locator(".plot-explorer")).toHaveAttribute("data-hydrated", "true");
  await expect(page.locator(".plot-map-fallback")).toBeVisible();
  await expect(page.locator(".plot-map-fallback")).toHaveAttribute("alt", /地形高程/);
  await page.unroute("**/tile.openstreetmap.org/**");
  await page.getByRole("button", { name: "重试公开地图", exact: true }).click();
  await expect(page.locator(".plot-map-fallback")).toHaveCount(0);
  await expect(page.locator(".public-map")).toHaveAttribute("data-map-ready", "true");
});

test("mobile about keeps explicit profile tabs", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 800 });
  await page.goto("./about/#plot-network");
  await page.locator(".plot-explorer").scrollIntoViewIfNeeded();
  await expect(page.locator(".plot-explorer")).toHaveAttribute("data-hydrated", "true");
  await expect(page.getByRole("tab", { name: "海拔剖面", exact: true })).toBeVisible();
  await page.getByRole("tab", { name: "地形示意", exact: true }).click();
  await expect(page.getByRole("tab", { name: "地形示意", exact: true })).toHaveAttribute("aria-selected", "true");
});

test("mobile map uses separated plot selection buttons", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 800 });
  await page.goto("./about/#plot-network");
  await page.locator(".plot-explorer").scrollIntoViewIfNeeded();
  await expect(page.locator(".plot-explorer")).toHaveAttribute("data-hydrated", "true");
  await page.locator(".plot-map-selector button").filter({ hasText: "TTZ-4" }).click();
  await expect(page.locator("#plot-detail h2")).toContainText("TTZ-4");
  await expect(page.locator(".plot-map-footer span")).toBeVisible();
});

test("gradient results remain the sole interactive body of the plots page", async ({ page }) => {
  await page.goto("./plots/");
  await expect(page.locator(".gradient-explorer")).toBeVisible();
  await expect(page.locator(".plot-explorer")).toHaveCount(0);
  await expect(page.locator("main h1")).toHaveText("海拔梯度监测结果");
  await page.locator(".gradient-explorer").scrollIntoViewIfNeeded();
  await expect(page.locator(".gradient-explorer")).toHaveAttribute("data-hydrated", "true");
  for (const tab of ["植被与木本植物", "兽类与地面活动鸟类", "生长速率与物候", "气温与湿度"]) {
    await page.getByRole("tab", { name: tab, exact: true }).click();
    await expect(page.getByRole("tab", { name: tab, exact: true })).toHaveAttribute("aria-selected", "true");
    await expect(page.locator(".gradient-panel .chart-canvas").first()).toBeVisible();
  }
  await page.getByRole("tab", { name: "植被与木本植物", exact: true }).click();
  await page.getByText("查看木本植物数据表", { exact: true }).click();
  await expect(page.locator(".gradient-data table").first()).toContainText("630");
  await expect(page.locator(".gradient-data table").first()).toContainText("23");
  await page.getByRole("tab", { name: "生长速率与物候", exact: true }).click();
  await page.getByText("查看生长速率与物候数据表", { exact: true }).click();
  await expect(page.locator(".gradient-data table")).toContainText("TTZ-9");
  await expect(page.locator(".gradient-data table")).toContainText("0.08");
  await page.locator(".gradient-toolbar select").selectOption("2023");
  await expect(page.locator(".gradient-chart").first()).toHaveAttribute("aria-label", /2023年/);
  await expect(page.locator(".gradient-explorer")).not.toContainText("苔藓");
  await expect(page.locator(".gradient-explorer")).toContainText("5%");
  await expect(page.locator(".gradient-explorer")).toContainText("95%");
  await page.getByText("计算方式", { exact: true }).click();
  await expect(page.locator(".phenology-method")).toContainText("Richards");
  await expect(page.locator(".phenology-method")).toContainText("0.05 cm");
});
