import { expect, test } from "@playwright/test";
test("loads weekly environment means without daily records or extrema", async ({ page }) => {
  const requests = [] as string[];
  const dailyRequests = [] as string[];
  page.on("request", request => {
    if (request.url().includes("/env-weekly/")) requests.push(request.url());
    if (request.url().includes("/env-daily/")) dailyRequests.push(request.url());
  });
  await page.goto("./data/?plot=TTZ-1&year=2024&topic=environment&metric=air_temperature");
  await expect(page.locator(".chart-canvas")).toBeVisible();
  await expect(page.locator("main")).toContainText("℃");
  await expect(page.locator(".chart-canvas")).toHaveAttribute("aria-label", /周均值/);
  await expect(page.locator("main")).toContainText("ISO周");
  await expect(page.locator("main")).toContainText("个周记录");
  await expect(page.locator("main")).not.toContainText("日最小值");
  await expect(page.locator("main")).not.toContainText("日最大值");
  await expect(page.locator("main")).not.toContainText("75%");
  await expect(page.locator(".quality-notice")).toHaveCount(0);
  await expect(page.locator(".data-table")).toHaveCount(0);
  await expect(page.locator("main")).not.toContainText("日汇总摘录");
  await expect.poll(() => requests.length, { timeout: 15000 }).toBeGreaterThan(0);
  expect(requests.every(url => url.includes("TTZ-1"))).toBeTruthy();
  expect(dailyRequests).toHaveLength(0);
});
test("growth defaults to species summaries and withheld soil has no internal rule notice", async ({ page }) => {
  await page.goto("./data/?plot=TTZ-1&year=2024&topic=growth");
  await expect(page.locator(".chart-canvas")).toBeVisible();
  await expect(page.locator("main")).not.toContainText("个体查询");
  await expect(page.locator("main")).not.toContainText("按树木编号");
  await page.goto("./data/?plot=TTZ-4&year=2024&topic=environment&metric=soil_temperature");
  await expect(page.locator(".quality-notice")).toHaveCount(0);
  await expect(page.locator("main")).not.toContainText("设备和合并规则");
});
test("failed data fetch preserves explanatory content and retry", async ({ page }) => {
  await page.route("**/data/env-weekly/**", route => route.abort());
  await page.goto("./data/?plot=TTZ-2&year=2024&topic=environment");
  await expect(page.getByRole("button", { name: "重试" })).toBeVisible();
  await expect(page.locator("main")).toContainText("指标说明");
});

test("recorded elevation mismatch is not shown as an internal quality notice", async ({ page }) => {
  await page.goto("./data/?plot=TTZ-9&year=2025&topic=environment&metric=air_temperature");
  await expect(page.locator(".chart-canvas")).toBeVisible();
  await expect(page.locator(".quality-notice")).toHaveCount(0);
  await expect(page.locator("main")).not.toContainText("原始记录海拔");
});
test("community shows 2019 woody species composition with basal area", async ({ page }) => {
  await page.goto("./data/?plot=TTZ-1&year=2019&topic=community");
  await expect(page.locator(".community-summary")).toContainText("种木本植物");
  await expect(page.locator(".community-summary")).toContainText("株木本植物个体");
  await expect(page.locator(".community-summary")).toContainText("2019");
  await expect(page.locator(".data-title")).toContainText("2019");
  await expect(page.locator(".data-title")).not.toContainText("2024");
  await expect(page.getByLabel("资料年份")).toHaveValue("2019");
  await expect(page.locator(".filter-bar")).not.toContainText("2024");
  expect(page.url()).not.toContain("year=2024");
  const table = page.locator(".community-species-table");
  await expect(table).toContainText("物种名");
  await expect(table).toContainText("个体数");
  await expect(table).toContainText("胸高断面积");
  await expect(table).toContainText("Pinus taiwanensis");
  await expect(table).toContainText("1.361");
  await expect(page.locator("main")).not.toContainText("指标说明");
});
test("growth shows precomputed boxplots without raw observations or individual query", async ({ page }) => {
  await page.goto("./data/?plot=TTZ-1&year=2024&topic=growth");
  await expect(page.locator(".chart-canvas")).toHaveAttribute("aria-label", /预计算箱线图/);
  await expect(page.locator(".chart-canvas")).toHaveAttribute("aria-label", /^(?!.*抖动散点).*$/);
  await expect(page.locator("main")).toContainText("预计算");
  await expect(page.locator("main")).toContainText("观测个体数");
  await expect(page.locator("main")).not.toContainText("匿名散点");
  await expect(page.locator("main")).not.toContainText("抖动散点");
  await expect(page.locator("main")).not.toContainText("个体查询");
  await expect(page.locator("main")).not.toContainText("按树木编号");
});

test("data and species detail pages omit source and version notes", async ({ page }) => {
  await page.goto("./data/");
  await expect(page.locator("main")).not.toContainText("Air_climate_hourly_data");
  await expect(page.locator("main")).not.toContainText("数据版本1.0");
  await page.goto("./species/sp-001/");
  await expect(page.locator("main")).toContainText("照片未经授权不得使用");
  await expect(page.locator("main")).not.toContainText("公开使用前须完成授权审核");
  await expect(page.locator("main")).not.toContainText("资料来源");
  await expect(page.locator("main")).not.toContainText("分类与保护信息沿用2021版本名录");
});

test("supports cross-plot and cross-year comparison modes and chart export only", async ({ page }) => {
  await page.goto("./data/?plot=TTZ-1&year=2024&topic=environment&metric=air_temperature");
  await expect(page.locator(".data-app")).toHaveAttribute("data-hydrated", "true");
  await expect(page.getByRole("button", { name: "导出 CSV" })).toHaveCount(0);
  await expect(page.getByRole("button", { name: "导出图表 PNG" })).toBeVisible();

  await page.getByLabel("视图模式").selectOption("compare-plots");
  await expect(page.locator(".compare-bar")).toBeVisible();
  await expect(page.locator(".data-title h2")).toContainText("跨样地对比");
  await expect(page.locator(".chart-canvas")).toHaveAttribute("aria-label", /多海拔样地/);
  expect(page.url()).toContain("mode=compare-plots");

  await page.getByLabel("视图模式").selectOption("compare-years");
  await expect(page.locator(".data-title h2")).toContainText("跨年份对比");
  await expect(page.locator(".chart-canvas")).toHaveAttribute("aria-label", /跨年/);
  expect(page.url()).toContain("mode=compare-years");

  await page.getByLabel("主题").selectOption("growth");
  await expect(page.locator(".data-title h2")).toContainText("物种年胸径生长量（跨年份对比）");
  await expect(page.locator(".chart-canvas")).toHaveAttribute("aria-label", /柱状图/);
});

