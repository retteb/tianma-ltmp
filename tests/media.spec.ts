import { expect, test } from "@playwright/test";

test("home uses the picture cover and monitoring equipment includes the two assigned images", async ({ page }) => {
  await page.goto("./");
  await expect(page.locator(".hero-photo img")).toHaveAttribute("src", /home-cover\.webp/);
  await expect(page.locator(".hero-photo img")).toHaveAttribute("alt", /冰瀑/);
  await expect(page.locator("main")).not.toContainText("影音记录");
  await expect(page.locator(".home-toc")).not.toContainText("影音记录");
  await expect(page.locator(".method-gallery h3")).toHaveText("监测设备");
  await expect(page.locator(".method-photo")).toHaveCount(7);
  await expect(page.locator(".method-photo img[src*='method-malaise-trap.webp']")).toHaveCount(1);
  await expect(page.locator(".method-photo img[src*='method-xylem-anatomy.webp']")).toHaveCount(1);
});

test("media page opens only from navigation and contains six photos and one video", async ({ page }) => {
  await page.goto("./");
  const link = page.locator(".desktop-nav").getByRole("link", { name: "影音记录", exact: true });
  await expect(link).toBeVisible();
  await link.click();
  await expect(page).toHaveURL(/\/media\/$/);
  await expect(page.locator("main h1")).toHaveText("影音记录");
  await expect(page.locator(".media-photo")).toHaveCount(6);
  await expect(page.locator(".media-video")).toHaveCount(1);
  await expect(page.locator(".media-video")).toHaveAttribute("controls", "");
  await expect(page.locator(".media-video")).toHaveAttribute("preload", "metadata");
  await expect(page.locator(".media-video source")).toHaveAttribute("src", /winter-field\.mp4/);
  await expect(page.locator("main")).not.toContainText("马氏网昆虫调查");
  await expect(page.locator("main")).not.toContainText("木质部解剖图");
  await expect(page.locator(".desktop-nav a[aria-current='page']")).toHaveText("影音记录");
});

test("media photos open an accessible enlargement dialog", async ({ page }) => {
  await page.goto("./media/");
  await page.locator(".media-photo-button").first().click();
  const dialog = page.locator("dialog.media-lightbox");
  await expect(dialog).toBeVisible();
  await expect(dialog.locator("img")).toHaveAttribute("alt", /.+/);
  await dialog.getByRole("button", { name: "关闭", exact: true }).click();
  await expect(dialog).not.toBeVisible();
});

test("media page uses two columns on mobile without horizontal overflow", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("./media/");
  expect(await page.locator(".media-grid").evaluate(el => getComputedStyle(el).gridTemplateColumns.split(" ").length)).toBe(2);
  const sizes = await page.evaluate(() => ({ content: document.documentElement.scrollWidth, viewport: window.innerWidth }));
  expect(sizes.content).toBeLessThanOrEqual(sizes.viewport);
  const imageBoxes = await page.locator(".media-photo-button img").evaluateAll(images => images.map(image => {
    const box = image.getBoundingClientRect();
    return { width: box.width, height: box.height };
  }));
  for (const box of imageBoxes) {
    expect(box.height).toBeLessThan(200);
    expect(box.width / box.height).toBeCloseTo(4 / 3, 1);
  }
});

test("media page hosts the original camera species snapshot with filters", async ({ page }) => {
  await page.goto("./media/#camera-species");
  await expect(page.locator(".species-app")).toHaveAttribute("data-hydrated", "true");
  await expect(page.getByRole("heading", { name: "红外相机物种快照", exact: true })).toBeVisible();
  await expect(page.locator(".species-card:visible")).toHaveCount(36);
  await page.getByLabel("类群").selectOption("兽类");
  await expect(page.locator(".species-card:visible")).toHaveCount(13);
  await page.getByLabel("保护等级").selectOption("一级");
  await expect(page.locator(".species-card:visible")).toHaveCount(1);
  await page.getByRole("button", { name: "重置筛选" }).click();
  await page.getByLabel("类群").selectOption("鸟类");
  await expect(page.locator(".species-card:visible")).toHaveCount(23);
});
