import { expect, test } from "@playwright/test";

test("Tiantangzhai occurrence totals and attribution", async ({ page }) => {
  await page.goto("./#results");
  await expect(page.locator(".gradient-explorer")).toHaveAttribute("data-hydrated", "true");
  await page.getByRole("tab", {name:"地表甲虫", exact:true}).click();
  await expect(page.locator(".beetle-heading")).toContainText("25 个形态种");
  await expect(page.locator(".beetle-heading")).toContainText("安徽大学万霞教授团队");
  await expect(page.locator(".beetle-heading")).toContainText("2023 年 6 月至 10 月");
  await expect(page.locator(".beetle-source a")).toHaveAttribute("href", "https://doi.org/10.1002/ece3.11492");
  await expect(page.locator(".gradient-panel details")).toHaveCount(0);
  await expect(page.locator(".gradient-panel")).not.toContainText("依据表 S1");
});

test("mobile beetle link opens the chart", async ({page}) => {
  await page.setViewportSize({width:360,height:800});
  await page.goto("./?result=beetles#results");
  await expect(page.getByRole("tab",{name:"地表甲虫"})).toHaveAttribute("aria-selected","true");
  await expect(page.locator(".gradient-chart[data-chart-ready] canvas")).toBeVisible();
  expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
});

test("mobile beetle catalog links to all 25 searchable taxa", async ({ page }) => {
  await page.setViewportSize({width:360,height:800});
  await page.goto("./species/?group=beetles");
  await expect(page.locator(".beetle-catalog tbody tr")).toHaveCount(25);
  await expect(page.locator(".catalog-table a[data-elevation]")).toHaveCount(25);
  expect(await page.locator(".table-scroll").evaluate(el => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(1);
  await page.getByLabel("搜索名录").fill("Carabus protenes");
  await expect(page.locator(".beetle-catalog tbody tr")).toContainText("630.22–1586.55");
  await page.locator(".beetle-catalog a").click();
  await expect(page.locator(".species-elevation-chart canvas")).toBeVisible();
  await page.getByLabel("搜索物种").focus();
  await expect(page.getByRole("listbox").getByRole("option")).toHaveCount(25);
  await page.getByLabel("搜索物种").fill("Synuchus sp.5");
  await page.getByRole("option",{name:/Synuchus sp.5/}).click();
  await expect(page.locator(".selected-species-chip")).toHaveCount(2);
  await expect(page.locator(".species-group-period")).toContainText("2023年6月至10月");
  expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
});
