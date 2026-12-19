import { expect, test, type Page } from "@playwright/test";
import speciesData from "../src/content/data/species-elevations.json" with { type: "json" };

async function addSpecies(page: Page, query: string) {
  await page.getByLabel("搜索物种").fill(query);
  await page.getByRole("listbox", { name: "物种搜索结果" }).getByRole("option").first().click();
}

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
test("growth defaults to species summaries and TTZ-4 soil means are available", async ({ page }) => {
  await page.goto("./data/?plot=TTZ-1&year=2024&topic=growth");
  await expect(page.locator(".chart-canvas")).toBeVisible();
  await expect(page.locator("main")).not.toContainText("个体查询");
  await expect(page.locator("main")).not.toContainText("按树木编号");
  await page.goto("./data/?plot=TTZ-4&year=2024&topic=environment&metric=soil_temperature");
  await expect(page.locator(".quality-notice")).toHaveCount(0);
  await expect(page.locator("main")).toContainText("有数值记录51周");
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
test("data explorer omits plant community and redirects legacy community links", async ({ page }) => {
  await page.goto("./data/?plot=TTZ-1&year=2019&topic=community");
  await expect(page.locator(".chart-canvas")).toBeVisible();
  await expect(page.getByLabel("主题")).toHaveValue("environment");
  await expect(page.getByLabel("主题").locator("option")).toHaveText(["环境监测", "树木生长", "物种海拔分布"]);
  await expect(page.locator(".community-composition")).toHaveCount(0);
  await expect(page.locator("main")).not.toContainText("植物群落");
  await expect(page).toHaveURL(/topic=environment/);
  expect(page.url()).not.toContain("topic=community");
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

test("环境监测按五年查询，切换生长主题时保留有效的年份", async ({ page }) => {
  await page.goto("./data/?topic=environment&plot=TTZ-9&year=2021&metric=soil_moisture");
  const years = page.getByRole("combobox", {name:"年份", exact:true});
  await expect(years).toHaveValue("2021");
  await expect(years.locator("option")).toHaveText(["2021","2022","2023","2024","2025"]);
  await expect(page.locator(".data-view")).toContainText("有数值记录49周");
  await page.getByLabel("视图模式").selectOption("compare-plots");
  await expect(page.locator(".data-view")).toContainText("有效49周");
  await page.getByLabel("视图模式").selectOption("compare-years");
  await expect(page.getByLabel("对比年份")).toHaveValue("2021—2025");
  await expect(page.locator(".data-view")).toContainText("2021年 有效49周");
  await expect(page.locator(".data-view")).toContainText("2025年 有效");
  await page.getByLabel("视图模式").selectOption("single");
  await page.getByLabel("主题").selectOption("growth");
  await expect(years.locator("option")).toHaveText(["2023","2024","2025"]);
  await expect(years).toHaveValue("2024");
  await page.getByLabel("主题").selectOption("environment");
  await expect(years).toHaveValue("2021");
});

test("2022 年湿度缺口与 TTZ-4 五年土壤记录", async ({ page }) => {
  await page.goto("./data/?topic=environment&plot=TTZ-4&year=2022&metric=relative_humidity");
  await expect(page.locator(".data-view")).toContainText("有数值记录36周");
  await page.getByRole("combobox", {name:"指标",exact:true}).selectOption("soil_temperature");
  await expect(page.locator(".data-view")).toContainText("有数值记录52周");
  await page.getByLabel("视图模式").selectOption("compare-years");
  await expect(page.getByLabel("对比年份")).toHaveValue("2021—2025");
  await expect(page.locator(".chart-canvas")).toHaveAttribute("aria-label", /2021年、2022年/);
  await expect(page.locator(".data-view")).toContainText("2022年 有效52周");
  await expect(page.locator(".data-view")).toContainText("2023年 有效27周");
  await expect(page.locator(".data-view")).toContainText("2024年 有效51周");
  await expect(page.locator(".data-view")).toContainText("2025年 有效52周");
});

test("连续时间序列与按周叠加可切换，月份筛选不压缩时间轴", async ({page}) => {
  await page.setViewportSize({width:360,height:840});
  await page.goto("./data/?topic=environment&plot=TTZ-2&metric=relative_humidity&mode=compare-years");
  const chart = page.locator(".chart-canvas");
  const month = page.getByRole("combobox", {name:"月份", exact:true});
  await expect(chart).toHaveAttribute("aria-label", /连续时间序列/);
  await expect(page.locator(".data-view")).toContainText("2022年 有效36周");
  await expect(month).toBeDisabled();
  await page.getByRole("button", {name:"同周叠加"}).click();
  await expect(chart).toHaveAttribute("aria-label", /按ISO周叠加/);
  await month.selectOption("08");
  await expect(page.locator(".data-view")).toContainText("2022年 有效0周");
  await page.reload();
  await expect(month).toHaveValue("08");
  await page.getByRole("button", {name:"连续时间序列"}).click();
  await expect(month).toHaveValue("");
  await expect(page.locator(".data-view")).toContainText("2022年 有效36周");
  await expect(chart.locator("canvas")).toBeVisible();
  expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
});

test("调查期随数据主题显示", async ({ page }) => {
  for (const group of ["woody", "bryophytes", "birds", "mammals", "beetles"] as const) {
    await page.goto(`./data/?topic=species&group=${group}`);
    await expect(page.locator(".page-intro .kicker")).toHaveText("MONITORING DATA");
    await expect(page.locator(".page-intro")).not.toContainText("2023—2025");
    await expect(page.locator(".species-group-period")).toContainText(speciesData.groups[group].period);
    await expect(page.locator(".data-status")).toHaveText("历史调查 · 非实时");
  }

  for (const topic of ["environment", "growth"]) {
    await page.goto(`./data/?topic=${topic}&year=2024`);
    await expect(page.getByLabel("主题")).toHaveValue(topic);
    await expect(page.getByRole("combobox", { name: "年份", exact: true })).toHaveValue("2024");
    await expect(page.locator(".data-status")).toHaveText(`${topic === "environment" ? 2021 : 2023}—2025年 · 历史监测 · 非实时`);
  }
});

test.describe("species elevation explorer", () => {
  test("species elevation starts empty and shows a single-record species", async ({ page }) => {
    await page.goto("./data/?topic=species&group=bryophytes");

    await expect(page.getByLabel("主题")).toHaveValue("species");
    await expect(page.locator(".species-group-period")).toContainText("2021年苔藓专项调查结果");
    await expect(page.getByText("请选择1—10个物种", { exact: true })).toBeVisible();
    await expect(page.locator(".species-elevation-chart")).toHaveCount(0);
    await expect(page.locator(".species-elevation-summary")).toHaveCount(0);

    await page.getByLabel("搜索物种").fill("卷叶丛本藓");
    await page.getByRole("option", { name: /卷叶丛本藓/ }).click();

    await expect(page.locator(".species-elevation-chart")).toHaveAttribute("aria-label", /苔藓植物/);
    await expect(page.locator(".species-elevation-chart")).toHaveAttribute("aria-label", /卷叶丛本藓/);
    await expect(page.locator(".species-elevation-chart")).toHaveAttribute("aria-label", /纵轴/);
    await expect(page.locator(".species-elevation-summary")).toHaveCount(0);
    await expect(page.locator(".species-summary-scroll")).toHaveCount(0);
    await expect(page.locator(".selected-species-chip")).toHaveCount(1);

    const url = new URL(page.url());
    expect(url.searchParams.get("group")).toBe("bryophytes");
    expect(url.searchParams.get("taxa")).toBe("bryophytes:Anoectangium thomsonii");
    for (const key of ["plot", "year", "metric", "month", "mode", "compare"]) {
      expect(url.searchParams.has(key)).toBe(false);
    }
  });

  test("species elevation dropdown opens on focus and sorts options by record count", async ({ page }) => {
    await page.goto("./data/?topic=species&group=bryophytes");
    const search = page.getByLabel("搜索物种");
    await search.focus();
    const options = page.getByRole("listbox", { name: "物种搜索结果" }).getByRole("option");
    await expect(options).toHaveCount(20);
    await expect(options.nth(0)).toContainText("暗绿多枝藓");
    await expect(options.nth(0)).toContainText("10 / 10样地");
    await expect(options.nth(1)).toContainText("短叶毛锦藓");
    await expect(options.nth(1)).toContainText("10 / 10样地");
    await expect(options.nth(2)).toContainText("八齿碎米藓");
    await expect(options.nth(2)).toContainText("8 / 10样地");

    await search.fill("青藓");
    await expect(options.first()).toContainText("毛尖青藓");
    await expect(options.first()).toContainText("7 / 10样地");

    await search.fill("");
    await search.press("ArrowDown");
    await expect(search).toHaveAttribute("aria-activedescendant", "species-option-1");
    for (let index = 0; index < 18; index += 1) await search.press("ArrowDown");
    await expect(search).toHaveAttribute("aria-activedescendant", "species-option-19");
    await expect.poll(() => page.getByRole("listbox", { name: "物种搜索结果" }).evaluate(element => element.scrollTop)).toBeGreaterThan(0);
  });

  test("species elevation reopens the dropdown when clicked after selecting a species", async ({ page }) => {
    await page.goto("./data/?topic=species&group=mammals");
    const search = page.getByLabel("搜索物种");
    await addSpecies(page, "猪獾");
    await expect(page.getByRole("listbox", { name: "物种搜索结果" })).toHaveCount(0);
    await search.click();
    const listbox = page.getByRole("listbox", { name: "物种搜索结果" });
    await expect(listbox).toBeVisible();
    await expect(listbox.getByRole("option").first()).toContainText("猪獾");
  });

  test("species elevation supports Latin search, removal, and clearing", async ({ page }) => {
    await page.goto("./data/?topic=species&group=bryophytes&taxa=bryophytes%3AAnoectangium%20thomsonii");
    await addSpecies(page, "Anomodon tristis");

    await expect(page.locator(".species-elevation-summary")).toHaveCount(0);
    await expect(page.locator(".selected-species-chip")).toHaveCount(2);
    await expect(page.locator(".species-elevation-chart")).toHaveAttribute("aria-label", /暗绿多枝藓/);

    await page.getByRole("button", { name: "移除卷叶丛本藓" }).click();
    await expect(page.locator(".selected-species-chip")).toHaveCount(1);
    await expect(page.locator(".species-elevation-chart")).toHaveAttribute("aria-label", /^(?!.*卷叶丛本藓).*暗绿多枝藓.*$/);
    await page.getByRole("button", { name: "清空全部物种" }).click();
    await expect(page.locator(".selected-species-chip")).toHaveCount(0);
    await expect(page.getByText("请选择1—10个物种", { exact: true })).toBeVisible();
    expect(new URL(page.url()).searchParams.has("taxa")).toBe(false);
  });

  test("species elevation restores valid URL taxa, ignores invalid IDs, and clears on group change", async ({ page }) => {
    const valid = "bryophytes:Anoectangium thomsonii";
    const otherGroup = "birds:sp-014";
    await page.goto(`./data/?topic=species&group=bryophytes&taxa=${encodeURIComponent(`missing,${valid},${otherGroup},${valid}`)}`);

    await expect(page.locator(".species-elevation-summary")).toHaveCount(0);
    await expect(page.locator(".selected-species-chip")).toContainText("卷叶丛本藓");
    await expect.poll(()=>new URL(page.url()).searchParams.get("taxa")).toBe(valid);
    await page.reload();
    await expect(page.locator(".species-elevation-summary")).toHaveCount(0);

    await page.getByRole("tab", { name: "鸟类", exact: true }).click();
    await expect(page.locator(".selected-species-chip")).toHaveCount(0);
    await expect(page.locator(".species-elevation-chart")).toHaveCount(0);
    expect(new URL(page.url()).searchParams.get("group")).toBe("birds");
    expect(new URL(page.url()).searchParams.has("taxa")).toBe(false);

    await page.goto("./data/?topic=species&group=invalid&taxa=missing");
    await expect(page.getByRole("tab", { name: "木本植物", exact: true })).toHaveAttribute("aria-selected", "true");
    await expect(page.getByText("请选择1—10个物种", { exact: true })).toBeVisible();
  });

  test("species elevation enforces the ten-species limit without duplicating taxa", async ({ page }) => {
    const species = speciesData.groups.bryophytes.species;
    const taxa = species.slice(0, 11).map(item => item.id);
    await page.goto(`./data/?topic=species&group=bryophytes&taxa=${encodeURIComponent(taxa.join(","))}`);

    await expect(page.locator(".selected-species-chip")).toHaveCount(10);
    await expect(page.getByText("最多选择10个物种", { exact: true })).toBeVisible();
    await expect(page.getByLabel("搜索物种")).toBeDisabled();
    expect(new URL(page.url()).searchParams.get("taxa")?.split(",")).toEqual(taxa.slice(0, 10));

    await page.getByRole("button", { name: `移除${species[0].name}` }).click();
    await expect(page.locator(".selected-species-chip")).toHaveCount(9);
    await addSpecies(page, species[0].latin_name);
    await expect(page.locator(".selected-species-chip")).toHaveCount(10);
    await expect(page.locator(".species-elevation-summary")).toHaveCount(0);
  });

  test("species elevation isolates requests and query state and fits a 390px viewport", async ({ page }) => {
    const requests: string[] = [];
    page.on("request", request => requests.push(request.url()));
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("./data/?topic=species&group=bryophytes&taxa=bryophytes%3AAnoectangium%20thomsonii&plot=TTZ-1&year=2024&metric=air_temperature&month=01&mode=compare-plots&compare=TTZ-2");

    await expect(page.locator(".data-app")).toHaveAttribute("data-hydrated", "true");
    await expect(page.locator(".selected-species-chip")).toHaveCount(1);
    await expect(page.locator(".species-elevation-summary")).toHaveCount(0);
    expect(requests.some(url => url.includes("/env-weekly/") || url.includes("growth-annual"))).toBe(false);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
    const url = new URL(page.url());
    for (const key of ["plot", "year", "metric", "month", "mode", "compare"]) {
      expect(url.searchParams.has(key)).toBe(false);
    }
  });

  test("species elevation keyboard navigation scrolls active options and supports selection and dismissal", async ({ page }) => {
    await page.goto("./data/?topic=species&group=bryophytes");
    const search = page.getByLabel("搜索物种");
    await search.fill("藓");
    const listbox = page.getByRole("listbox", { name: "物种搜索结果" });
    await expect(listbox.getByRole("option")).toHaveCount(20);
    await expect(search).toHaveAttribute("aria-activedescendant", "species-option-0");
    expect(await listbox.evaluate(element => element.scrollTop)).toBe(0);
    expect(await listbox.evaluate(element => {
      const listRect = element.getBoundingClientRect();
      const optionRect = document.getElementById("species-option-12")!.getBoundingClientRect();
      return optionRect.bottom > listRect.bottom;
    })).toBe(true);

    for (let index = 0; index < 12; index += 1) await search.press("ArrowDown");
    await expect(search).toHaveAttribute("aria-activedescendant", "species-option-12");
    await expect.poll(() => listbox.evaluate(element => element.scrollTop)).toBeGreaterThan(0);
    await expect.poll(() => listbox.evaluate(element => {
      const listRect = element.getBoundingClientRect();
      const active = document.getElementById("species-option-12")!;
      const optionRect = active.getBoundingClientRect();
      return optionRect.top >= listRect.top && optionRect.bottom <= listRect.bottom;
    })).toBe(true);

    await search.press("ArrowUp");
    await expect(search).toHaveAttribute("aria-activedescendant", "species-option-11");
    const activeName = await listbox.locator(".active strong").textContent();
    await search.press("Enter");
    await expect(search).toHaveValue("");
    await expect(listbox).toHaveCount(0);
    await expect(page.locator(".selected-species-chip")).toHaveCount(1);
    await expect(page.locator(".selected-species-chip")).toContainText(activeName!);

    await search.fill("藓");
    await search.press("ArrowDown");
    await expect(search).toHaveAttribute("aria-activedescendant", "species-option-1");
    await search.press("Escape");
    await expect(search).toHaveValue("");
    await expect(page.getByRole("listbox", { name: "物种搜索结果" })).toHaveCount(0);
    await expect(page.locator(".selected-species-chip")).toHaveCount(1);
  });
});


test("微气候衍生指标与更新后的土壤周均值", async ({page}) => {
  await page.goto("./data/?topic=environment&plot=TTZ-10&year=2025&metric=soil_temperature");
  const metric = page.getByRole("combobox", { name: "指标", exact: true });
  await expect(page.locator(".data-view")).toContainText("有数值记录32周");
  await expect(metric.locator("option")).toHaveCount(9);
  for (const id of ["air_soil_difference", "surface_soil_difference"]) {
    await metric.selectOption(id);
    await expect(page.locator(".metric-help")).toContainText("正值");
    await expect(page.locator(".data-view")).toContainText("有数值记录32周");
  }
  await page.goto("./data/?topic=environment&plot=TTZ-2&year=2025&metric=vpd");
  await expect(metric).toHaveValue("vpd");
  await expect(page.locator(".data-view")).toContainText("有数值记录46周");
  await expect(page.locator(".chart-caption")).toContainText("kPa");
});
