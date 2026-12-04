import { expect, test } from "@playwright/test";
test("loads selected environment chunk and shows units and coverage", async ({ page }) => {
  const requests = [] as string[];
  page.on("request", request => { if (request.url().includes("/env-daily/")) requests.push(request.url()); });
  await page.goto("/data/?plot=TTZ-1&year=2024&topic=environment&metric=air_temperature");
  await expect(page.locator(".chart-canvas")).toBeVisible();
  await expect(page.locator("main")).toContainText("℃");
  await expect(page.locator("main")).toContainText("75%");
  await expect(page.locator(".data-table")).toContainText("2024");
  expect(requests.length).toBeGreaterThan(0);
  expect(requests.every(url => url.includes("TTZ-1"))).toBeTruthy();
});
test("growth defaults to species summaries and TTZ-4 soil is withheld", async ({ page }) => {
  await page.goto("/data/?plot=TTZ-1&year=2024&topic=growth");
  await expect(page.locator(".chart-canvas")).toBeVisible();
  await expect(page.locator("main")).toContainText("个体查询");
  await page.goto("/data/?plot=TTZ-4&year=2024&topic=environment&metric=soil_temperature");
  await expect(page.locator(".quality-notice").filter({ hasText: "TTZ-4" })).toContainText("不生成默认合并结果");
});
test("failed data fetch preserves explanatory content and retry", async ({ page }) => {
  await page.route("**/data/env-daily/**", route => route.abort());
  await page.goto("/data/?plot=TTZ-2&year=2024&topic=environment");
  await expect(page.getByRole("button", { name: "重试" })).toBeVisible();
  await expect(page.locator("main")).toContainText("指标说明");
});

test("recorded elevation mismatch is disclosed", async ({ page }) => {
  await page.goto("/data/?plot=TTZ-9&year=2025&topic=environment&metric=air_temperature");
  await expect(page.locator(".chart-canvas")).toBeVisible();
  await expect(page.locator(".quality-notice").filter({ hasText: "692" })).toContainText("原始记录海拔");
});
