import { expect, test } from "@playwright/test";
test("home monitoring section includes seven monitoring equipment and fieldwork photos without source captions", async ({ page }) => {
  await page.goto("./#methods");
  await page.locator(".method-gallery").scrollIntoViewIfNeeded();
  await expect(page.locator(".method-photo")).toHaveCount(7);
  await expect(page.locator(".method-gallery")).toContainText("树木生长环");
  await expect(page.locator(".method-gallery")).toContainText("空气温湿度监测设备");
  await expect(page.locator(".method-gallery")).toContainText("无人机激光雷达航测");
  await expect(page.locator(".method-gallery h3")).toHaveText("监测设备");
  await expect(page.locator(".method-gallery")).toContainText("马氏网昆虫调查");
  await expect(page.locator(".method-gallery")).toContainText("木质部解剖图");
  await expect(page.locator(".method-gallery")).not.toContainText("报告");
  await expect(page.locator(".method-gallery")).not.toContainText("图 35");
  const images = page.locator(".method-photo img");
  for (let index = 0; index < 7; index++) {
    await expect(images.nth(index)).toHaveAttribute("alt", /.+/);
    await expect.poll(() => images.nth(index).evaluate(image => image instanceof HTMLImageElement && image.complete && image.naturalWidth > 0), { timeout: 15000 }).toBeTruthy();
  }
});
