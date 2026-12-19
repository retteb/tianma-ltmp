import { expect, test } from "@playwright/test";

test.beforeEach(async ({ page }) => {
  await page.goto("./species/");
  await expect(page.locator(".species-catalog")).toHaveAttribute("data-hydrated", "true");
});

test("仅为有唯一海拔记录匹配的名录条目显示入口", async ({ page }) => {
  const links = page.locator(".catalog-table a[data-elevation]");
  const note = page.getByText("本期仅提供草本名录，暂无对应海拔记录");
  for (const [name, count] of [
    ["苔藓植物", 171], ["地表甲虫", 25], ["鸟类", 23], ["兽类", 13], ["草本植物", 0], ["木本植物", 110],
  ] as const) {
    await page.getByRole("tab", { name, exact: true }).click();
    await expect(links).toHaveCount(count);
    await expect(note).toBeVisible({ visible: name === "草本植物" });
  }

  await page.getByLabel("搜索名录").fill("Viburnum dilatatum");
  await expect(page.locator(".catalog-table tbody tr")).toHaveCount(2);
  await expect(page.getByRole("row").filter({ hasText: "荚蒾sp" }).getByRole("link")).toHaveCount(0);
  await expect(links).toHaveCount(1);
  await expect(links).toHaveAccessibleName("查看海拔记录（荚蒾）");
});

for (const [tab, name, group, id] of [
  ["地表甲虫", "Carabus protenes", "beetles", "beetles:Carabus protenes"],
  ["木本植物", "台湾松", "woody", "woody:Pinus taiwanensis"],
  ["苔藓植物", "南亚顶鳞苔", "bryophytes", "bryophytes:Acrolejeunea sandvicensis"],
  ["鸟类", "白冠长尾雉", "birds", "birds:sp-015"],
  ["兽类", "赤腹松鼠", "mammals", "mammals:sp-002"],
]) {
  test(`从名录进入${name}海拔图并在刷新后保留选择`, async ({ page, baseURL }) => {
    await page.getByRole("tab", { name: tab, exact: true }).click();
    await page.getByLabel("搜索名录").fill(name);
    const link = page.getByRole("link", { name: `查看海拔记录（${name}）`, exact: true });
    await expect(link).toBeVisible();
    await link.click();
    const chart = page.locator(".species-elevation-chart");
    const selection = new RegExp(`已选物种：${name}$`);
    await expect(chart).toHaveAttribute("aria-label", selection);
    const url = new URL(page.url());
    expect(url.pathname).toBe(new URL("./data/", baseURL).pathname);
    expect(url.searchParams.get("topic")).toBe("species");
    expect(url.searchParams.get("group")).toBe(group);
    expect(url.searchParams.get("taxa")).toBe(id);
    await page.reload();
    await expect(chart).toHaveAttribute("aria-label", selection);
  });
}
