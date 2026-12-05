import { expect, test } from "@playwright/test";

test("seven navigation groups are available including research results", async ({ page }) => {
  await page.goto("./");
  for (const label of ["首页", "平台概况", "海拔样地", "监测内容", "数据探索", "物种快照", "科研成果"]) {
    await expect(page.getByRole("link", { name: label, exact: true }).first()).toBeVisible();
  }
  await expect(page.locator(".desktop-nav a[aria-current='page']")).toHaveText("首页");
  await expect(page.locator(".site-footer")).toContainText("网站版本 2.0");
});

test("active navigation highlights current and nested routes", async ({ page }) => {
  await page.goto("./results/");
  await expect(page.locator(".desktop-nav a[aria-current='page']")).toHaveText("科研成果");

  await page.goto("./plots/ttz-1/");
  await expect(page.locator(".desktop-nav a[aria-current='page']")).toHaveText("海拔样地");
  await expect(page.locator(".community-species-table")).toContainText("Pinus taiwanensis");
  await expect(page.locator(".entity-pager")).toContainText("TTZ-2");

  await page.goto("./species/sp-001/");
  await expect(page.locator(".desktop-nav a[aria-current='page']")).toHaveText("物种快照");
});

test("sticky header remains fixed at viewport top when scrolling", async ({ page }) => {
  await page.goto("./about/");
  const overflowX = await page.evaluate(() => getComputedStyle(document.documentElement).overflowX);
  expect(overflowX).toBe("clip");
  await page.evaluate(() => window.scrollTo(0, 600));
  const top = await page.locator(".site-header").evaluate((el) => el.getBoundingClientRect().top);
  expect(Math.round(top)).toBe(0);
});

test("plot detail archives are linked from both about explorer and plots gradient page", async ({ page }) => {
  await page.goto("./about/?plot=TTZ-4#plot-network");
  const archiveLink = page.locator("#plot-detail a", { hasText: "样地档案" });
  await expect(archiveLink).toBeVisible();
  await archiveLink.click();
  await expect(page).toHaveURL(/\/plots\/ttz-4\/$/);
  await expect(page.locator("main h1")).toContainText("1293米");

  await page.goto("./plots/");
  await page.locator(".vegetation-card", { hasText: "TTZ-10" }).click();
  await expect(page).toHaveURL(/\/plots\/ttz-10\/$/);
});
