import { expect, test } from "@playwright/test";

test("home has traceable content", async ({ page }) => {
  await page.goto("./");
  await expect(page).toHaveTitle(/天马/);
  await expect(page.locator("main h1")).toHaveCount(1);
  await expect(page.locator("html")).toHaveAttribute("lang", "zh-CN");
  await expect(page.locator("body")).not.toContainText("D:\\DBS");
  await expect(page.locator("main")).toContainText(/数据|监测|调查|研究/);
});

test("home presents the five sections once each in the specified order", async ({ page }) => {
  await page.goto("./");
  await expect(page.locator("main h1")).toHaveText("天马国家级自然保护区海拔梯度长期观测平台");
  const ids = await page.locator("main > section[id]").evaluateAll((nodes) => nodes.map((node) => node.id));
  expect(ids).toEqual(["location", "plots", "methods", "results", "contact"]);
  const headings = await page.locator("main > section[id] .section-heading h2").allTextContents();
  expect(headings).toEqual(["自然地理", "海拔样地", "监测内容", "监测结果", "联系方式"]);
  await expect(page.locator(".home-toc a")).toHaveCount(5);
});

test("home sections own their content without duplication or unwanted links", async ({ page }) => {
  await page.goto("./");
  await expect(page.locator("section.hero a")).toHaveCount(0);
  await expect(page.locator('#results a[href*="data"]')).toHaveCount(0);
  for (const text of ["金寨县", "天堂寨", "大别山", "9.3—13.9", "78.7%—88.9%", "常绿针叶林"]) {
    await expect(page.locator("#location")).toContainText(text);
  }
  await expect(page.locator("#location .metric-card")).toHaveCount(0);
  await expect(page.locator("#location .environment-grid")).toHaveCount(0);
  await expect(page.locator(".plot-explorer")).toHaveCount(1);
  await expect(page.locator("#plots .plot-explorer")).toHaveCount(1);
  await expect(page.locator(".method-card")).toHaveCount(6);
  await expect(page.locator("#methods .method-card")).toHaveCount(6);
  await expect(page.locator(".gradient-explorer")).toHaveCount(1);
  await expect(page.locator("#results .gradient-explorer")).toHaveCount(1);
  await expect(page.locator(".species-app")).toHaveCount(0);
  await expect(page.locator("main")).not.toContainText("建设单位");
  await expect(page.locator(".finding-list")).toHaveCount(0);
  await expect(page.locator("body")).not.toContainText("科研成果");
  await expect(page.locator("main")).not.toContainText("沿海拔，读懂一座山的变化");
  await expect(page.locator("main")).not.toContainText("数据使用与引用");
  await expect(page.locator("main")).not.toContainText("建设历程");
  await expect(page.locator("body")).not.toContainText("使用与引用");
  await expect(page.locator("main")).toContainText("2025");
});

test("public pages show copyright and data policy links without source notes", async ({ page }) => {
  for (const path of ["./", "./data/", "./species/", "./plots/ttz-1/", "./species/sp-001/"]) {
    await page.goto(path);
    await expect(page.locator(".source-note")).toHaveCount(0);
    await expect(page.locator("body")).not.toContainText("资料来源");
    await expect(page.locator(".site-footer")).toContainText("© 2026");
    await expect(page.locator(".site-footer a")).toHaveText(["版权声明","数据使用规范","安全反馈"]);
  }
});

test("public monitoring content omits internal rules", async ({ page }) => {
  await page.goto("./");
  await expect(page.locator("#methods")).not.toContainText("发布数据的质量控制");
  await expect(page.locator("#methods")).not.toContainText("75%");
});

test("contact section shows public contact information and co-builders without a faculty profile link", async ({ page }) => {
  await page.goto("./#contact");
  await expect(page.locator("#contact")).toContainText("宋坤");
  await expect(page.locator("#contact")).toContainText("副教授");
  await expect(page.locator("#contact")).toContainText("ksong@des.ecnu.edu.cn");
  await expect(page.locator("#contact")).toContainText("资环楼310");
  await expect(page.locator("#contact")).toContainText("上海市闵行区东川路500号");
  await expect(page.locator("#contact")).toContainText("华东师范大学与安徽天马国家级自然保护区管理局共同建设");
  await expect(page.locator("body")).not.toContainText("faculty.ecnu.edu.cn");
});
