import { expect, test } from "@playwright/test";

test("木本名录按记录计数", async ({ page }) => {
  await page.goto("./species/");
  await expect(page.locator(".species-catalog")).toHaveAttribute("data-hydrated", "true");
  const count = page.locator(".catalog-count");
  await expect(count).toHaveText("当前显示 111 / 111 条记录");
  await page.getByLabel("搜索名录").fill("Viburnum dilatatum");
  await expect(count).toHaveText("当前显示 2 / 111 条记录");
  await expect(page.locator(".catalog-table tbody tr")).toHaveCount(2);
  await page.getByRole("button", { name: "重置筛选" }).click();
  await expect(count).toHaveText("当前显示 111 / 111 条记录");
});

test("species catalog separates six groups and searches plant taxonomy", async ({ page }) => {
  await page.goto("./species/");
  await expect(page.locator(".species-catalog")).toHaveAttribute("data-hydrated", "true");
  await expect(page.locator("main h1")).toHaveText("物种名录");
  await expect(page.locator(".page-intro p")).toHaveCount(0);
  for (const tab of ["木本植物", "草本植物", "苔藓植物", "鸟类", "兽类", "地表甲虫"]) {
    await expect(page.getByRole("tab", { name: tab, exact: true })).toBeVisible();
  }
  await expect(page.locator(".catalog-table tbody tr")).toHaveCount(111);
  await page.getByLabel("搜索名录").fill("台湾松");
  await expect(page.locator(".catalog-table tbody tr")).toHaveCount(1);
  await expect(page.locator(".catalog-table")).toContainText("Pinaceae");
  await page.getByRole("button", { name: "重置筛选" }).click();
  await page.getByRole("tab", { name: "草本植物", exact: true }).click();
  await expect(page.locator(".catalog-table tbody tr")).toHaveCount(109);
  await page.getByLabel("搜索名录").fill("麦冬");
  await expect(page.locator(".catalog-table tbody tr")).toHaveCount(3);
  await expect(page.getByRole("cell", { name: "麦冬", exact: true })).toHaveCount(1);
  await page.getByRole("tab", { name: "苔藓植物", exact: true }).click();
  await expect(page.locator(".catalog-table tbody tr")).toHaveCount(171);
  await expect(page.locator(".catalog-table tbody tr").first()).toContainText("南亚顶鳞苔");
  await expect(page.locator(".catalog-table tbody tr").first()).toContainText("Acrolejeunea sandvicensis (Gottsche) Steph.");
  await expect(page.locator(".catalog-table tbody tr").first()).toContainText("细鳞苔科");
  await expect(page.locator(".catalog-table tbody tr").first()).toContainText("Lejeuneaceae");
  await expect(page.locator(".catalog-table tbody tr").first()).toContainText("顶鳞苔属");
  await page.getByLabel("搜索名录").fill("耳叶苔科");
  await expect(page.locator(".catalog-table tbody tr")).toHaveCount(9);
});

test("animal groups are text-only catalogs with taxonomy search", async ({ page }) => {
  await page.goto("./species/");
  await expect(page.locator(".species-catalog")).toHaveAttribute("data-hydrated", "true");
  await page.getByRole("tab", { name: "兽类", exact: true }).click();
  await expect(page.locator(".catalog-table tbody tr")).toHaveCount(13);
  await expect(page.locator(".species-card")).toHaveCount(0);
  await expect(page.locator(".species-filters")).toHaveCount(0);
  await expect(page.locator(".catalog-table")).toContainText("Erinaceidae");
  await page.getByLabel("搜索名录").fill("赤腹松鼠");
  await expect(page.locator(".catalog-table tbody tr")).toHaveCount(1);
  await page.getByRole("tab", { name: "鸟类", exact: true }).click();
  await expect(page.locator(".catalog-table tbody tr")).toHaveCount(23);
  await expect(page.locator(".species-card")).toHaveCount(0);
});

test("species search and detail navigation work after moving the snapshot", async ({ page }) => {
  await page.goto("./species/");
  await expect(page.locator(".species-catalog")).toHaveAttribute("data-hydrated", "true");
  await page.getByRole("tab", { name: "鸟类", exact: true }).click();
  await page.getByLabel("搜索名录").fill("白冠长尾雉");
  await expect(page.locator(".catalog-table tbody tr")).toHaveCount(1);
  await page.goto("./media/?plot=TTZ-1#camera-species");
  await expect(page.locator(".species-app")).toHaveAttribute("data-hydrated", "true");
  await expect(page.locator(".species-card:visible").first()).toContainText("1587");
  await expect(page.locator(".chart-caption")).toHaveText("正在显示TTZ-1样地（海拔1587米）内的相机记录。");
  await page.goto("./species/sp-001/");
  await expect(page.locator(".breadcrumb")).toContainText("返回红外相机物种快照");
  await expect(page.locator(".breadcrumb a")).toHaveAttribute("href", /\/media\/#camera-species$/);
  await expect(page.locator(".species-detail-taxonomy").first()).toContainText("Erinaceidae");
  await expect(page.locator(".species-detail-taxonomy").nth(1)).toContainText("刺猬属");
  await expect(page.locator(".elevation-chip").first()).toContainText("m");
  await expect(page.locator(".entity-pager")).toContainText("下一物种");
});
