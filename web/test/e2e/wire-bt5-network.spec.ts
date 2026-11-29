// File: web/test/e2e/wire-bt5-network.spec.ts
// Wire BT-5: during real user actions in a (headless Chromium) browser, record which live endpoints the page itself calls.
// Writes ../wire-results/bt5-network.json. Reads only: no wallet, no key, no transaction.
// Note: headless Chromium via Playwright, not Dami's own Chrome (the real-wallet check there is DH-7).
import { mkdirSync, writeFileSync } from "node:fs";
import { expect, test, type Page } from "@playwright/test";

const OUT = "../wire-results/bt5-network.json";
const FAILED_BORROW = "0x732ed09973811f9bb0a0bb07dcb47f263f5f358443e2377192a049b1ad1e32ea";
const results: Record<string, unknown> = {};

function watch(page: Page): { hosts: () => Record<string, number>; rpcMethods: () => string[]; locals: () => string[]; targets: () => string[] } {
  const hosts: Record<string, number> = {};
  const methods = new Set<string>();
  const targets = new Set<string>();
  const locals = new Set<string>();
  page.on("request", (req) => {
    const u = new URL(req.url());
    if (u.hostname === "127.0.0.1") { if (u.pathname.startsWith("/api/")) locals.add(`${req.method()} ${u.pathname}${u.search.slice(0, 12)}`); return; }
    hosts[u.hostname] = (hosts[u.hostname] ?? 0) + 1;
    if (u.hostname.includes("rpc") && req.method() === "POST") {
      try { const body = JSON.parse(req.postData() ?? "{}"); for (const b of Array.isArray(body) ? body : [body]) { if (b.method) methods.add(b.method); const to = b.params?.[0]?.to; if (to) targets.add(String(to).toLowerCase()); } } catch { /* not json */ }
    }
  });
  return { hosts: () => hosts, rpcMethods: () => [...methods], locals: () => [...locals], targets: () => [...targets] };
}

test("rescue page: the browser itself reads the vault and QIELend over the QIE RPC", async ({ page }) => {
  const w = watch(page);
  await page.goto("/rescue/0x85dc8944ED69055938B61a5b6478045Dffca47dF");
  await page.waitForTimeout(8_000); // the page re-polls about every 30 s, so networkidle would wait for the next poll
  await expect(page.locator("main")).toBeVisible();
  results.rescue = { hosts: w.hosts(), rpcMethods: w.rpcMethods(), rpcTargets: w.targets(), localApi: w.locals() };
  expect(Object.keys(w.hosts()).some((h) => h.includes("rpc") && h.includes("qie.digital"))).toBe(true);
});

test("borrow page: typing an amount makes the page call the QIELend quote API and the RPC", async ({ page }) => {
  const w = watch(page);
  await page.goto("/app/borrow");
  await page.waitForLoadState("networkidle", { timeout: 45_000 });
  await page.getByRole("textbox").first().fill("2");
  await page.waitForTimeout(3_000);
  results.borrow = { hosts: w.hosts(), rpcMethods: w.rpcMethods(), rpcTargets: w.targets(), localApi: w.locals() };
  expect(w.hosts()["api.qielend.qie.digital"] ?? 0).toBeGreaterThan(0);
});

test("status-truth page: the page calls our API, which calls the Wallet MCP server-side (browser never contacts the MCP host)", async ({ page }) => {
  const w = watch(page);
  await page.goto(`/status-truth?tx=${FAILED_BORROW}`);
  await page.waitForLoadState("networkidle", { timeout: 45_000 });
  await page.waitForTimeout(3_000);
  results.statusTruth = { hosts: w.hosts(), localApi: w.locals(), bodyMentionsDisagree: /disagree|contradict|says success|QIELend refused/i.test(await page.locator("main").innerText()) };
  expect(w.hosts()["mcp.qie.digital"]).toBeUndefined();
});

test.afterAll(() => {
  mkdirSync("../wire-results", { recursive: true });
  writeFileSync(OUT, JSON.stringify(results, null, 2));
});
