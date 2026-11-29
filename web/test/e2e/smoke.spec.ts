// File: web/test/e2e/smoke.spec.ts
// Playwright smoke on a production build (pnpm build && pnpm e2e). Reads only: no wallet, no key, no transaction.
import { expect, test } from "@playwright/test";

test("landing shows the rule and the honest premise on a phone", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1 })).toContainText("relative's pledge can repay your QIELend loan");
  await expect(page.getByText("No liquidation has fired on QIELend yet")).toBeVisible();
  await expect(page.getByRole("note")).toContainText("TEAM wallets are listed and labelled");
});

test("every public route renders without a wallet", async ({ page }) => {
  for (const path of ["/census", "/proof", "/demo", "/keeper", "/app/borrow", "/app/pledge", "/app/rescue", "/status-truth"]) {
    const res = await page.goto(path);
    expect(res?.status(), path).toBeLessThan(400);
    await expect(page.locator("main")).toBeVisible();
  }
});

test("the proof page quotes the corrected claims, never the old figures", async ({ page }) => {
  await page.goto("/proof");
  await expect(page.getByText("distinct qQUSDC borrowers ever")).toBeVisible();
  const text = await page.locator("main").innerText();
  expect(text).not.toMatch(/0 of 60|13 borrowers/);
});

test("health endpoint answers", async ({ request }) => {
  const res = await request.get("/api/health");
  expect(res.ok()).toBe(true);
  expect((await res.json()).ok).toBe(true);
});

test("the dust route refuses cleanly when no key is configured", async ({ request }) => {
  const res = await request.post("/api/dust", { data: { address: "0x00000000000000000000000000000000000000a1" } });
  expect(res.status()).toBe(503);
  expect((await res.json()).reason).toBe("DISABLED");
});
