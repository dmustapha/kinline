// Livetest findings on https://kinline-eta.vercel.app, pinned so they do not come back.
// L-2 the landing feed age was a deploy-time snapshot shown as "now"; L-3 no page linked the source repo;
// L-4 tiny loading placeholders let the footer jump (CLS 0.23 to 0.30); L-5 /proof <dl> held nested divs (a11y);
// L-6 x-powered-by sent and no Permissions-Policy; L-7 a pledge under the minimum had no inline note.
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import config from "../next.config";

const read = (p: string) => readFileSync(resolve(__dirname, "..", p), "utf8");

describe("live surface fixes (livetest)", () => {
  it("L-2 the landing reads the feed age live and stamps any fallback with its block", () => {
    const src = read("app/page.tsx");
    expect(src).toMatch(/readPrices\(\)/);
    expect(src).toMatch(/as of block \$\{feedAge\.snapshotBlock\}/);
    expect(src).not.toMatch(/formatAge\(Number\(claimValue\("feed-age"\)\)\)\} old\.<\/span>/);
  });
  it("L-3 the footer links the source repository when it is configured", () => {
    const src = read("components/Shell.tsx");
    expect(src).toMatch(/REPO_URL \? <a href=\{REPO_URL\}/);
    expect(src).toMatch(/Source code/);
  });
  it("L-4 page-level loading placeholders reserve height", () => {
    expect(read("app/loading.tsx")).toMatch(/reserve-page/);
    expect(read("components/RescuePanel.tsx")).toMatch(/reserve-page mx-auto max-w-drive/);
    expect(read("app/globals.css")).toMatch(/@utility reserve-page \{\n  min-height: 70vh;/);
    expect(read("components/PledgeFlow.tsx")).toMatch(/reserve-page mt-4"><Skeleton/);
  });
  it("L-5 every <dt>/<dd> in the add-chain list is a direct child of the row", () => {
    const src = read("components/AddChainCard.tsx");
    expect(src).not.toMatch(/<div className="min-w-0"><dt/);
    expect(src).toMatch(/<div key=\{r.label\} className="well relative py-2 pl-3 pr-20">\n\s+<dt /);
  });
  it("L-5b the pledge summary <dl> holds only dt/dd groups, and an empty slot reads 'No pledge now'", () => {
    const src = read("components/PledgeFlow.tsx");
    const dl = src.slice(src.indexOf("<dl className=\"mt-6"), src.indexOf("</dl>", src.indexOf("<dl className=\"mt-6")));
    expect(dl).not.toMatch(/<Pill/);
    expect(src + read("components/RescuePanel.tsx")).not.toMatch(/No pledge yet/);
  });
  it("L-6 no x-powered-by and a Permissions-Policy on every route", async () => {
    expect(config.poweredByHeader).toBe(false);
    const rules = await config.headers!();
    const keys = rules.flatMap((r) => r.headers.map((h) => h.key));
    expect(keys).toContain("Permissions-Policy");
  });
  it("L-7 a pledge under the minimum says the vault would refuse it", () => {
    expect(read("components/PledgeFlow.tsx")).toMatch(/below the smallest pledge of \$\{minText\} QUSDC; the vault would refuse it/);
  });
  it("shipped copy in the touched files has no em dash", () => {
    for (const f of ["app/page.tsx", "components/Shell.tsx", "components/PledgeFlow.tsx", "components/AddChainCard.tsx", "app/loading.tsx"]) {
      expect(read(f)).not.toMatch(/\u2014/);
    }
  });
});
