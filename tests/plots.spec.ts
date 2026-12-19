import { expect, test } from "@playwright/test";

test("homepage plot section uses a public map and selects plots", async ({ page }) => {
  await page.goto("./?plot=TTZ-4#plots");
  await expect(page.locator("#plot-detail h3")).toContainText("TTZ-4");
  await expect(page.locator(".public-map")).toBeVisible();
  await expect(page.locator(".plot-map-selector button")).toHaveCount(10);
  await page.locator(".plot-map-selector button").filter({ hasText: "TTZ-3" }).click();
  await expect(page.locator("#plot-detail h3")).toContainText("TTZ-3");
  await expect(page.locator(".plot-tabs")).toHaveCount(0);
  await expect(page.locator(".plot-explorer")).toHaveAttribute("data-hydrated", "true");
  await expect(page.locator(".public-map")).toHaveAttribute("data-map-ready", "true");
  await expect(page.locator(".plot-map")).toContainText("OpenStreetMap");
});

test("public map tile failure shows the report terrain map fallback", async ({ page }) => {
  await page.route("**/tile.openstreetmap.org/**", route => route.abort());
  await page.goto("./#plots");
  await page.locator(".plot-explorer").scrollIntoViewIfNeeded();
  await expect(page.locator(".plot-explorer")).toHaveAttribute("data-hydrated", "true");
  await expect(page.locator(".plot-map-fallback")).toBeVisible();
  await expect(page.locator(".plot-map-fallback")).toHaveAttribute("alt", /地形高程/);
  await page.unroute("**/tile.openstreetmap.org/**");
  await page.getByRole("button", { name: "重试公开地图", exact: true }).click();
  await expect(page.locator(".plot-map-fallback")).toHaveCount(0);
  await expect(page.locator(".public-map")).toHaveAttribute("data-map-ready", "true");
});

test("mobile map uses separated plot selection buttons without extra tabs", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 800 });
  await page.goto("./#plots");
  await page.locator(".plot-explorer").scrollIntoViewIfNeeded();
  await expect(page.locator(".plot-explorer")).toHaveAttribute("data-hydrated", "true");
  await expect(page.locator(".plot-tabs")).toHaveCount(0);
  await expect(page.locator(".public-map")).toBeVisible();
  await page.locator(".plot-map-selector button").filter({ hasText: "TTZ-4" }).click();
  await expect(page.locator("#plot-detail h3")).toContainText("TTZ-4");
  await expect(page.locator(".plot-map-footer span")).toBeVisible();
});

test("homepage results section hosts the gradient explorer", async ({ page }) => {
  await page.goto("./#results");
  await expect(page.locator("#results .gradient-explorer")).toBeVisible();
  await expect(page.locator("#results .section-heading h2")).toHaveText("监测结果");
  await expect(page.locator("#results .section-heading")).not.toContainText("各数据集的调查时段与统计口径分别标注。");
  await page.locator(".gradient-explorer").scrollIntoViewIfNeeded();
  await expect(page.locator(".gradient-explorer")).toHaveAttribute("data-hydrated", "true");
  for (const tab of ["木本植物", "兽类与地面活动鸟类", "生长速率与物候", "森林微气候", "土壤理化指标"]) {
    await page.getByRole("tab", { name: tab, exact: true }).click();
    await expect(page.getByRole("tab", { name: tab, exact: true })).toHaveAttribute("aria-selected", "true");
    await expect(page.locator(".gradient-panel .chart-canvas").first()).toBeVisible();
  }
  await page.getByRole("tab", { name: "土壤理化指标", exact: true }).click();
  await page.locator(".gradient-toolbar select").selectOption("total_phosphorus");
  await expect(page.locator(".gradient-chart").first()).toHaveAttribute("aria-label", /全磷/);
  await page.getByText("查看土壤理化数据表", { exact: true }).click();
  const soilFirstRow = await page.locator(".gradient-data table tbody tr").first().locator("td").allTextContents();
  expect(soilFirstRow).toEqual(["630", "4.19", "0.27", "0.37", "3.37", "2.31", "4.58", "8.50"]);
  const soilLastRow = await page.locator(".gradient-data table tbody tr").last().locator("td").allTextContents();
  expect(soilLastRow).toEqual(["1587", "4.07", "0.43", "0.74", "6.26", "2.41", "6.08", "5.04"]);
  await expect(page.locator(".gradient-data table")).toContainText("铵态氮（mg/kg）");
  await page.getByRole("tab", { name: "木本植物", exact: true }).click();
  await expect(page.locator(".vegetation-card")).toHaveCount(0);
  await expect(page.locator(".gradient-panel")).not.toContainText("优势种");
  await expect(page.locator(".gradient-panel")).not.toContainText("植被类型");
  await expect(page.locator(".gradient-explorer")).not.toContainText("胸径径向生长起止日期");
  await page.getByText("查看木本植物数据表", { exact: true }).click();
  await expect(page.locator(".gradient-data table").first()).toContainText("630");
  await expect(page.locator(".gradient-data table").first()).toContainText("23");
  await page.getByRole("tab", { name: "生长速率与物候", exact: true }).click();
  await page.getByText("查看生长速率与物候数据表", { exact: true }).click();
  await expect(page.locator(".gradient-data table")).toContainText("TTZ-9");
  await expect(page.locator(".gradient-data table")).toContainText("0.08");
  await page.locator(".gradient-toolbar select").selectOption("2023");
  await expect(page.locator(".gradient-chart").first()).toHaveAttribute("aria-label", /2023年/);
  await expect(page.locator(".gradient-panel")).not.toContainText("苔藓");
  await expect(page.locator(".gradient-explorer")).toContainText("5%");
  await expect(page.locator(".gradient-explorer")).toContainText("95%");
  await page.getByText("计算方式", { exact: true }).click();
  await expect(page.locator(".phenology-method")).toContainText("Richards");
  await expect(page.locator(".phenology-method")).toContainText("0.05 cm");
});


test("animal records use the integer elevations of their fixed plots", async ({ page }) => {
  await page.goto("./#results");
  await page.getByRole("tab", { name: "兽类与地面活动鸟类", exact: true }).click();
  await page.getByText("查看动物记录种数表", { exact: true }).click();
  const elevations = await page.locator(".gradient-data table tbody tr td:first-child").allTextContents();
  expect(elevations).toEqual(["630", "677", "918", "991", "1084", "1166", "1293", "1423", "1514", "1587"]);
});


test("functional traits follow growth and show PCA, metric comparison and the full table", async ({ page }) => {
  await page.goto("./#results");
  const tabs = await page.locator(".gradient-tabs").getByRole("tab").allTextContents();
  expect(tabs.indexOf("植物功能性状")).toBe(tabs.indexOf("生长速率与物候") + 1);
  await page.getByRole("tab", { name: "植物功能性状", exact: true }).click();
  await expect(page.locator(".trait-pca .chart-canvas")).toBeVisible();
  await expect(page.locator(".trait-pca-summary")).toContainText("57.62%");
  await expect(page.locator(".trait-table tbody tr")).toHaveCount(39);
  await page.locator(".trait-metric-select").selectOption("leaf_nitrogen_percent");
  await expect(page.locator(".trait-metric-chart .chart-canvas")).toHaveAttribute("aria-label", /叶氮含量/);
  const firstTraitRow = await page.locator(".trait-table tbody tr").first().locator("td").allTextContents();
  expect(firstTraitRow).toEqual(["白檀", "Symplocos tanakana", "27.40", "249.56", "2.37", "0.96", "80.42", "30.30"]);
});

test("functional trait charts fit a mobile viewport", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("./#results");
  await page.getByRole("tab", { name: "植物功能性状", exact: true }).click();
  await expect(page.locator(".trait-pca .chart-canvas")).toHaveAttribute("data-chart-ready", "true");
  const dimensions = await page.evaluate(() => ({
    bodyWidth: document.body.scrollWidth,
    viewportWidth: window.innerWidth,
    chartWidth: document.querySelector(".trait-pca .chart-canvas")?.getBoundingClientRect().width,
    panelWidth: document.querySelector(".gradient-panel")?.clientWidth,
  }));
  expect(dimensions.bodyWidth).toBeLessThanOrEqual(dimensions.viewportWidth);
  expect(dimensions.chartWidth).toBeLessThanOrEqual(dimensions.panelWidth ?? 0);
});

test("the wide functional trait table scrolls inside its container on mobile", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("./#results");
  await page.getByRole("tab", { name: "植物功能性状", exact: true }).click();
  const tableScroll = page.locator(".trait-table-details .table-scroll");
  const dimensions = await tableScroll.evaluate(element => ({
    clientWidth: element.clientWidth,
    scrollWidth: element.scrollWidth,
    overflowX: getComputedStyle(element).overflowX,
  }));
  expect(dimensions.scrollWidth).toBeGreaterThan(dimensions.clientWidth);
  expect(dimensions.overflowX).toBe("auto");
});

test("bryophyte richness follows woody plants as a line chart without the distribution matrix", async ({ page }) => {
  await page.goto("./#results");
  await expect(page.locator(".gradient-explorer")).toHaveAttribute("data-hydrated", "true");
  const tabs = await page.locator(".gradient-tabs").getByRole("tab").allTextContents();
  expect(tabs.indexOf("苔藓植物")).toBe(tabs.indexOf("木本植物") + 1);
  await page.getByRole("tab", { name: "苔藓植物", exact: true }).click();
  await expect(page.locator(".bryophyte-chart .chart-canvas")).toHaveAttribute("aria-label", /点线图/);
  await expect(page.locator(".bryophyte-chart .chart-canvas")).toHaveAttribute("data-chart-ready", "true");
  await expect(page.locator(".gradient-panel")).not.toContainText("每个样地按有记录的物种数汇总，采用与木本植物丰富度一致的点线图。");
  await expect(page.locator(".bryophyte-richness-table tbody tr")).toHaveCount(10);
  await expect(page.getByText("查看苔藓海拔分布表", { exact: true })).toHaveCount(0);
  await expect(page.locator(".bryophyte-distribution-table")).toHaveCount(0);
});

test("forest microclimate shows four gradients and twelve months at ten elevations", async ({page})=>{
  await page.goto("./?result=microclimate#results");
  await expect(page.locator(".mc [data-chart-ready=true]")).toHaveCount(4);
  for (const label of ["空气温度","空气相对湿度","土壤温度","土壤湿度"]) {
    await page.locator(".mc-choices").getByRole("button",{name:label,exact:true}).click();
    await expect(page.locator(".mc-grid button")).toHaveCount(label.startsWith("土壤") ? 108 : 120);
    await expect(page.locator(".mc-grid button").first()).toHaveAttribute("aria-label",new RegExp(label));
  }
  await page.locator(".mc-grid button").last().click();
  await expect(page.locator(".mc-read")).toContainText("TTZ-10");
  await page.locator(".mc summary").click();
  await expect(page.locator(".mc tbody tr")).toHaveCount(10);
});
