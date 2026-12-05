import { expect, test } from "@playwright/test";

test("compact navigation has 物种快照 without research results or footer", async ({ page }) => {
  await page.goto("./");
  for (const label of ["首页", "数据探索", "物种快照"]) {
    await expect(page.locator(".desktop-nav").getByRole("link", { name: label, exact: true })).toBeVisible();
  }
  await expect(page.locator(".desktop-nav a")).toHaveCount(3);
  await expect(page.locator("body")).not.toContainText("科研成果");
  await expect(page.locator(".desktop-nav a[aria-current='page']")).toHaveText("首页");
  await expect(page.locator(".site-footer")).toHaveCount(0);
});

test("active navigation highlights current and nested routes", async ({ page }) => {
  await page.goto("./data/");
  await expect(page.locator(".desktop-nav a[aria-current='page']")).toHaveText("数据探索");

  await page.goto("./plots/ttz-1/");
  await expect(page.locator(".desktop-nav a[aria-current='page']")).toHaveCount(0);
  await expect(page.locator(".community-species-table")).toContainText("Pinus taiwanensis");
  await expect(page.locator(".entity-pager")).toContainText("TTZ-2");

  await page.goto("./species/");
  await expect(page.locator(".desktop-nav a[aria-current='page']")).toHaveText("物种快照");

  await page.goto("./species/sp-001/");
  await expect(page.locator(".desktop-nav a[aria-current='page']")).toHaveText("物种快照");
});

test("species nav item opens the standalone species snapshot page", async ({ page }) => {
  await page.goto("./data/");
  await page.locator(".desktop-nav").getByRole("link", { name: "物种快照", exact: true }).click();
  await expect(page).toHaveURL(/\/species\/$/);
  await expect(page.locator(".species-app")).toBeVisible();
});

test("sticky header remains fixed at viewport top when scrolling", async ({ page }) => {
  await page.goto("./");
  const overflowX = await page.evaluate(() => getComputedStyle(document.documentElement).overflowX);
  expect(overflowX).toBe("clip");
  await page.evaluate(() => window.scrollTo(0, 600));
  const top = await page.locator(".site-header").evaluate((el) => el.getBoundingClientRect().top);
  expect(Math.round(top)).toBe(0);
});

test("plot detail archives are linked from the homepage plot and results sections", async ({ page }) => {
  await page.goto("./?plot=TTZ-4#plots");
  await expect(page.locator("#plot-detail h3")).toContainText("TTZ-4");
  const archiveLink = page.locator("#plot-detail a", { hasText: "样地档案" });
  await expect(archiveLink).toBeVisible();
  await archiveLink.click();
  await expect(page).toHaveURL(/\/plots\/ttz-4\/$/);
  await expect(page.locator("main h1")).toContainText("1293米");

  await page.goto("./#results");
  await page.locator(".vegetation-card", { hasText: "TTZ-10" }).click();
  await expect(page).toHaveURL(/\/plots\/ttz-10\/$/);
});

test("retired v1 routes redirect to the matching homepage section", async ({ page }) => {
  const cases: [string, RegExp][] = [
    ["./about/", /\/#location$/],
    ["./about/?plot=TTZ-4#plot-network", /\/\?plot=TTZ-4#plots$/],
    ["./methods/", /\/#methods$/],
    ["./plots/", /\/#results$/],
    ["./results/", /\/$/],
  ];
  for (const [from, to] of cases) {
    await page.goto(from);
    await expect(page).toHaveURL(to);
    await expect(page.locator("main h1")).toHaveText("天马国家级自然保护区海拔梯度长期观测平台");
  }
  await page.goto("./about/?plot=TTZ-4#plot-network");
  await expect(page.locator("#plot-detail h3")).toContainText("TTZ-4");
});
