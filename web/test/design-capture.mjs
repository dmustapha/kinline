// Design-cycle screenshot capture (headless Chromium, read-only, no wallet). Usage:
//   node test/design-capture.mjs <outDir> <baseUrl> <label>
// Captures every route at 1440x900 and 390x844 (full page), waits for the network to settle and forces a settle delay.
import { chromium } from "@playwright/test";
import { mkdirSync } from "node:fs";

const [outDir, base, label] = process.argv.slice(2);
const ROUTES = [
  ["home", "/"], ["borrow", "/app/borrow"], ["pledge", "/app/pledge?borrower=0x85dc8944ED69055938B61a5b6478045Dffca47dF"],
  ["rescue-list", "/app/rescue"], ["rescue-0x85dc", "/rescue/0x85dc8944ED69055938B61a5b6478045Dffca47dF"],
  ["rescue-live", "/rescue/0x8cda928514d6f03a2f3b6d0c592bd45c92218300"], ["rescue-live2", "/rescue/0x67f69af62478bd718da1b9639ed387b95759dc83"], ["rescue-live3", "/rescue/0x2d0aecc715e105bc223110387f73c35b04d3d2e6"], ["skin", "/skin"],
  ["census", "/census"], ["proof", "/proof"], ["status-truth", "/status-truth"], ["demo", "/demo"], ["keeper", "/keeper"],
];
const SIZES = [["1440", 1440, 900], ["390", 390, 844]];
const only = process.env.ONLY ? process.env.ONLY.split(",") : null;

mkdirSync(outDir, { recursive: true });
const browser = await chromium.launch();
try {
  for (const [w, width, height] of SIZES) {
    const ctx = await browser.newContext({ viewport: { width, height }, deviceScaleFactor: 1 });
    const page = await ctx.newPage();
    for (const [name, path] of ROUTES) {
      if (only && !only.includes(name)) continue;
      try {
        await page.goto(base + path, { waitUntil: "networkidle", timeout: 45_000 });
      } catch { /* slow chain reads: capture what rendered */ }
      await page.waitForTimeout(Number(process.env.SETTLE ?? 3500));
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);
      await page.screenshot({ path: `${outDir}/${label}-${name}-${w}.png`, fullPage: true });
      console.log(`${label}-${name}-${w}.png overflowX=${overflow}`);
    }
    await ctx.close();
  }
} finally {
  await browser.close();
}
