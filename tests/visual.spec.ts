import { expect, test } from "@playwright/test";

test("home uses the field cover photo without hero action links", async ({ page }) => {
  await page.goto("./");
  await expect(page.locator(".hero-photo img")).toBeVisible();
  await expect(page.locator(".hero-photo img")).toHaveAttribute("alt", /冰瀑/);
  await expect(page.locator(".hero-art svg")).toHaveCount(0);
  await expect(page.locator(".hero-actions")).toHaveCount(0);
  await expect(page.locator("section.hero a")).toHaveCount(0);
});

test("mobile monitoring cards and photos use compact two-column grids", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("./#methods");
  const methods = await page.locator(".method-grid").evaluate(el => getComputedStyle(el).gridTemplateColumns.split(" ").length);
  const photos = await page.locator(".method-photo-grid").evaluate(el => getComputedStyle(el).gridTemplateColumns.split(" ").length);
  expect(methods).toBe(2);
  expect(photos).toBe(2);
  const detail = page.locator(".method-mobile-details").first();
  await expect(detail).toBeVisible();
  expect(await detail.evaluate(el => el.hasAttribute("open"))).toBe(false);
  await detail.locator("summary").click();
  await expect(detail.locator("p")).toBeVisible();
});

test("species gallery uses four columns on desktop and two on mobile", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.goto("./media/#camera-species");
  expect(await page.locator(".species-grid").evaluate(el => getComputedStyle(el).gridTemplateColumns.split(" ").length)).toBe(4);
  await page.setViewportSize({ width: 390, height: 844 });
  expect(await page.locator(".species-grid").evaluate(el => getComputedStyle(el).gridTemplateColumns.split(" ").length)).toBe(2);
});

test("growth chart renders single-observation species without JavaScript errors", async ({ page }) => {
  const errors = [] as string[];
  page.on("pageerror", error => errors.push(error.message));
  await page.goto("./data/?plot=TTZ-1&year=2024&topic=growth");
  await expect(page.locator(".chart-canvas[aria-label*='箱线图']")).toBeVisible();
  await page.waitForTimeout(300);
  expect(errors).toEqual([]);
});

test("growth chart loads only precomputed annual summaries and hides raw scatter data", async ({ page }) => {
  const requests = [] as string[];
  page.on("request", request => requests.push(request.url()));
  await page.goto("./data/?plot=TTZ-1&year=2024&topic=growth");
  await expect(page.locator(".chart-canvas[aria-label*='箱线图']")).toBeVisible();
  await expect(page.locator("main")).not.toContainText("抖动散点");
  expect(requests.some(url => url.includes("growth-annual.json"))).toBeTruthy();
  expect(requests.some(url => url.includes("/growth/TTZ-"))).toBe(false);
});
