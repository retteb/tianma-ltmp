import { expect, test } from "@playwright/test";

test("compact navigation has 物种名录 with rights footer", async ({ page }) => {
  await page.goto("./");
  for (const label of ["首页", "数据探索", "森林结构", "物种名录", "影音记录"]) {
    await expect(page.locator(".desktop-nav").getByRole("link", { name: label, exact: true })).toBeVisible();
  }
  await expect(page.locator(".desktop-nav a")).toHaveText(["首页", "数据探索", "森林结构", "物种名录", "影音记录"]);
  await expect(page.locator("main")).not.toContainText("森林结构");
  await expect(page.locator("body")).not.toContainText("科研成果");
  await expect(page.locator(".desktop-nav a[aria-current='page']")).toHaveText("首页");
  await expect(page.locator(".site-footer")).toContainText("© 2026");
  await expect(page.locator(".site-footer a")).toHaveText(["版权声明","数据使用规范","安全反馈"]);
});

test("active navigation highlights current and nested routes", async ({ page }) => {
  await page.goto("./data/");
  await expect(page.locator(".desktop-nav a[aria-current='page']")).toHaveText("数据探索");

  await page.goto("./plots/ttz-1/");
  await expect(page.locator(".desktop-nav a[aria-current='page']")).toHaveCount(0);
  await expect(page.locator(".community-species-table")).toContainText("Pinus taiwanensis");
  await expect(page.locator(".entity-pager")).toContainText("TTZ-2");

  await page.goto("./media/");
  await expect(page.locator(".desktop-nav a[aria-current='page']")).toHaveText("影音记录");

  await page.goto("./species/");
  await expect(page.locator(".desktop-nav a[aria-current='page']")).toHaveText("物种名录");

  await page.goto("./species/sp-001/");
  await expect(page.locator(".desktop-nav a[aria-current='page']")).toHaveText("物种名录");
});

test("species nav item opens the standalone species snapshot page", async ({ page }) => {
  await page.goto("./data/");
  await page.locator(".desktop-nav").getByRole("link", { name: "物种名录", exact: true }).click();
  await expect(page).toHaveURL(/\/species\/$/);
  await expect(page.locator(".species-catalog")).toBeVisible();
});

test("sticky header remains fixed at viewport top when scrolling", async ({ page }) => {
  await page.goto("./");
  const overflowX = await page.evaluate(() => getComputedStyle(document.documentElement).overflowX);
  expect(overflowX).toBe("clip");
  await page.evaluate(() => window.scrollTo(0, 600));
  const top = await page.locator(".site-header").evaluate((el) => el.getBoundingClientRect().top);
  expect(Math.round(top)).toBe(0);
});

test("plot detail archives are linked from the homepage plot section", async ({ page }) => {
  await page.goto("./?plot=TTZ-4#plots");
  await expect(page.locator("#plot-detail h3")).toContainText("TTZ-4");
  const archiveLink = page.locator("#plot-detail a", { hasText: "样地档案" });
  await expect(archiveLink).toBeVisible();
  await archiveLink.click();
  await expect(page).toHaveURL(/\/plots\/ttz-4\/$/);
  await expect(page.locator("main h1")).toContainText("1293米");
});

test("plot cards and archives omit associated species links", async ({ page }) => {
  await page.goto("./#plots");
  await expect(page.getByRole("link", { name: "查看关联物种", exact: true })).toHaveCount(0);
  await page.goto("./plots/ttz-1/");
  await expect(page.getByRole("link", { name: "查看关联物种", exact: true })).toHaveCount(0);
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
