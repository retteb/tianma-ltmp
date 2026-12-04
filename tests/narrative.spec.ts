import { expect, test } from "@playwright/test";
const paths = ["./", "./about/", "./methods/", "./results/"];
for (const path of paths) test(`narrative page ${path} has traceable content`, async ({ page }) => {
  await page.goto(path);
  await expect(page).toHaveTitle(/天马/);
  await expect(page.locator("main h1")).toHaveCount(1);
  await expect(page.locator("html")).toHaveAttribute("lang", "zh-CN");
  await expect(page.locator("body")).not.toContainText("D:\\DBS");
  await expect(page.locator("main")).toContainText(/数据|监测|调查|研究/);
});
test("home uses the formal platform name and dated metrics", async ({ page }) => {
  await page.goto("./");
  await expect(page.locator("h1")).toHaveText("天马国家级自然保护区海拔梯度长期观测平台");
  await expect(page.locator("main")).not.toContainText("沿海拔，读懂一座山的变化");
  await expect(page.locator(".metric-card")).toHaveCount(4);
  await expect(page.locator(".method-card")).toHaveCount(6);
  await expect(page.locator(".elevation-mini")).toHaveCount(0);
  await expect(page.locator(".finding-list")).toHaveCount(0);
  await expect(page.locator("main")).not.toContainText("从观测记录到科学认识");
  await expect(page.locator("main")).not.toContainText("监测内容与方法");
  await expect(page.locator("main")).toContainText("2025");
});
test("about introduces the platform and owns the fixed plot network without repetition", async ({ page }) => {
  await page.goto("./about/");
  await expect(page.locator("main h1")).toHaveText("平台概况");
  for (const text of ["地理位置", "自然条件", "金寨县", "天堂寨", "大别山", "固定样地网络"]) {
    await expect(page.locator("main")).toContainText(text);
  }
  await expect(page.locator("main")).not.toContainText("数据使用与引用");
  await expect(page.locator("main")).not.toContainText("建设历程");
  await expect(page.locator("main")).not.toContainText("通过公开地图、海拔剖面和地形示意查看样地位置及群落档案");
  await expect(page.locator("body")).not.toContainText("使用与引用");
  await expect(page.locator("#plot-network .plot-explorer")).toHaveCount(1);
  await expect(page.locator("#plot-network .section-heading h2")).toHaveText("固定样地网络");
});
test("plots page does not duplicate the fixed plot explorer", async ({ page }) => {
  await page.goto("./plots/");
  await expect(page.locator(".plot-explorer")).toHaveCount(0);
  await expect(page.locator(".gradient-explorer")).toHaveCount(1);
  await page.goto("./");
  await expect(page.locator(".plot-explorer")).toHaveCount(0);
  await expect(page.locator(".gradient-explorer")).toHaveCount(0);
});
test("public methods page is named monitoring content and omits internal rules", async ({ page }) => {
  await page.goto("./methods/");
  await expect(page.locator("main h1")).toHaveText("监测内容");
  await expect(page.locator("main")).not.toContainText("发布数据的质量控制");
  await expect(page.locator("main")).not.toContainText("75%");
});
test("species page is named species snapshot", async ({ page }) => {
  await page.goto("./species/");
  await expect(page.locator("main h1")).toHaveText("物种快照");
});

test("about and footer show public contact information without a faculty profile link", async ({ page }) => {
  await page.goto("./about/");
  await expect(page.locator("#contact")).toContainText("宋坤");
  await expect(page.locator("#contact")).toContainText("副教授");
  await expect(page.locator("#contact")).toContainText("ksong@des.ecnu.edu.cn");
  await expect(page.locator("#contact")).toContainText("资环楼310");
  await expect(page.locator("#contact")).toContainText("上海市闵行区东川路500号");
  await expect(page.locator(".site-footer")).toContainText("联系平台");
  await expect(page.locator(".site-footer a[href='mailto:ksong@des.ecnu.edu.cn']")).toBeVisible();
  await expect(page.locator("body")).not.toContainText("faculty.ecnu.edu.cn");
});
