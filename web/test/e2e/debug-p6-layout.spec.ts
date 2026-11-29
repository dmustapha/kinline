// File: web/test/e2e/debug-p6-layout.spec.ts
// Debug phase 6 layout and navigation pins (F-17, F-20, F-21, F-22, F-24). Reads only: no wallet, no transaction.
import { expect, test } from "@playwright/test";

const NEAR_LINE = "0x85dc8944ED69055938B61a5b6478045Dffca47dF";

test("the TEAM banner describes the counts honestly (F-24)", async ({ page }) => {
  await page.goto("/");
  const note = page.getByRole("note").first();
  await expect(note).toContainText("TEAM wallets are listed and labelled");
  await expect(note).toContainText("Counts are addresses, not people");
});

test("/proof does not scroll sideways at 360 px (F-20)", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 740 });
  await page.goto("/proof");
  await expect(page.locator("main")).toBeVisible();
  const width = await page.evaluate(() => document.documentElement.scrollWidth);
  expect(width).toBeLessThanOrEqual(360);
});

test("every nav link is at least 44 px tall at 390 px (F-22)", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  const links = page.getByRole("navigation", { name: "Main" }).getByRole("link");
  const count = await links.count();
  expect(count).toBeGreaterThan(3);
  for (let i = 0; i < count; i++) {
    const box = await links.nth(i).boundingBox();
    expect(box?.height ?? 0, `nav link ${i}`).toBeGreaterThanOrEqual(44);
  }
});

test("a demo step link navigates without a full page reload (F-17)", async ({ page }) => {
  await page.goto("/demo");
  const borrow = page.getByRole("link", { name: "Open borrow" });
  await expect(borrow).toBeVisible({ timeout: 30_000 });
  await page.evaluate(() => { (window as unknown as { __kinlineMarker?: number }).__kinlineMarker = 42; });
  await borrow.click();
  await page.waitForURL("**/app/borrow");
  const marker = await page.evaluate(() => (window as unknown as { __kinlineMarker?: number }).__kinlineMarker);
  expect(marker).toBe(42);
});

test("the health gauge labels do not overlap at 360 px (F-21)", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 740 });
  await page.goto(`/rescue/${NEAR_LINE}`);
  await expect(page.locator("main")).toBeVisible();
  // The gauge is drawn only when the vault can read a health for this live position; otherwise there is nothing to pin.
  const meter = page.getByRole("meter");
  const drawn = await meter.waitFor({ timeout: 30_000 }).then(() => true).catch(() => false);
  test.skip(!drawn, "no readable live health for the staged position right now");
  // Below md the labels are a legend list right after the bar.
  const legend = meter.locator("xpath=following-sibling::ul[1]/li");
  await expect(legend).toHaveCount(2);
  const a = await legend.nth(0).boundingBox();
  const b = await legend.nth(1).boundingBox();
  expect(a && b).toBeTruthy();
  if (!a || !b) return;
  const overlap = a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height;
  expect(overlap).toBe(false);
});
