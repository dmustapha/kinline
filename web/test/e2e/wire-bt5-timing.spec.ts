// File: web/test/e2e/wire-bt5-timing.spec.ts
// Wire 5.7 helper: per-request timing of the rescue page, to find what makes it settle late. Writes ../wire-results/rescue-timing.json.
import { mkdirSync, writeFileSync } from "node:fs";
import { test } from "@playwright/test";

test("rescue page request timing", async ({ page }) => {
  test.skip(process.env.WIRE_TIMING !== "1", "one-off evidence run: WIRE_TIMING=1 pnpm e2e wire-bt5-timing");
  const rows: { host: string; method: string; rpc: string; ms: number; status: number | null; failed: string | null }[] = [];
  const started = new Map<string, number>();
  page.on("request", (r) => started.set(r.url() + r.postData(), Date.now()));
  page.on("requestfinished", async (r) => {
    const u = new URL(r.url());
    if (u.hostname === "127.0.0.1" || !u.hostname.includes("qie.digital")) return;
    const t = Date.now() - (started.get(r.url() + r.postData()) ?? Date.now());
    let rpc = "";
    try { const b = JSON.parse(r.postData() ?? "{}"); rpc = (Array.isArray(b) ? b : [b]).map((x: { method?: string; params?: [{ to?: string; data?: string }] }) => `${x.method}:${x.params?.[0]?.to?.slice(0, 8) ?? ""}:${x.params?.[0]?.data?.slice(0, 10) ?? ""}`).join(","); } catch { /* none */ }
    rows.push({ host: u.hostname, method: r.method(), rpc, ms: t, status: (await r.response())?.status() ?? null, failed: null });
  });
  page.on("requestfailed", (r) => {
    const u = new URL(r.url());
    if (!u.hostname.includes("qie.digital")) return;
    rows.push({ host: u.hostname, method: r.method(), rpc: "", ms: Date.now() - (started.get(r.url() + r.postData()) ?? Date.now()), status: null, failed: r.failure()?.errorText ?? "failed" });
  });
  const t0 = Date.now();
  await page.goto("/rescue/0x85dc8944ED69055938B61a5b6478045Dffca47dF");
  const text = await page.locator("main").innerText();
  const firstContentMs = Date.now() - t0;
  await page.waitForLoadState("networkidle", { timeout: 60_000 });
  mkdirSync("../wire-results", { recursive: true });
  writeFileSync("../wire-results/rescue-timing.json", JSON.stringify({ firstMainTextMs: firstContentMs, networkIdleMs: Date.now() - t0, mainTextHead: text.slice(0, 200), rows }, null, 2));
});
