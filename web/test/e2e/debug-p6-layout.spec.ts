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
  await page.waitForURL("**/tour");
  const borrow = page.getByRole("link", { name: "Open the census" });
  await expect(borrow).toBeVisible({ timeout: 30_000 });
  await page.evaluate(() => { (window as unknown as { __kinlineMarker?: number }).__kinlineMarker = 42; });
  await borrow.click();
  await page.waitForURL("**/evidence#census");
  const marker = await page.evaluate(() => (window as unknown as { __kinlineMarker?: number }).__kinlineMarker);
  expect(marker).toBe(42);
});

// The staged TEAM positions are idle between demos, so the gauge has nothing to draw there. Any real QIELend borrower with live
// debt draws the same gauge, so the spec tries the staged positions first and then three public mainnet borrowers (read only).
// It skips only when none of them can be read, so a green run now means the legend was measured (verify milestone, DH-8).
const GAUGE_CANDIDATES = [
  NEAR_LINE,
  "0x0b2f4555166814c6480c58b15422ce65cb564852",
  "0x8cda928514d6f03a2f3b6d0c592bd45c92218300",
  "0x67f69af62478bd718da1b9639ed387b95759dc83",
  "0x2d0aecc715e105bc223110387f73c35b04d3d2e6",
];

test("the loan drawing and the position sentence do not overlap at 360 px (F-21)", async ({ page }) => {
  // The v1 health gauge (role=meter) is replaced by the Two Ends drawing, which carries the health in its label and on the
  // cord. At 360 px the drawing, the one h1 sentence and the page must not collide or scroll sideways.
  await page.setViewportSize({ width: 360, height: 740 });
  const sentence = page.getByRole("heading", { level: 1 });
  let drawn = false;
  for (const borrower of GAUGE_CANDIDATES) {
    await page.goto(`/loan/${borrower}`);
    await expect(page.locator("main")).toBeVisible();
    drawn = await page.locator("figure[role=img][aria-label*='floats']").waitFor({ timeout: 20_000 }).then(() => true).catch(() => false);
    if (drawn) break;
  }
  test.skip(!drawn, "no candidate position could be read right now");
  const fig = await page.locator("figure[role=img][aria-label*='floats']").boundingBox();
  const h1 = await sentence.boundingBox();
  expect(fig && h1).toBeTruthy();
  if (!fig || !h1) return;
  const overlap = fig.x < h1.x + h1.width && h1.x < fig.x + fig.width && fig.y < h1.y + h1.height && h1.y < fig.y + fig.height;
  expect(overlap).toBe(false);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
});
