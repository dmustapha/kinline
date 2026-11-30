// File: web/test/debug-p6-copy-and-config.test.ts
// F-8 banned phrases, F-24 banner, F-23 staged default, F-19 feed line, F-14 QIELend codes, F-17 client navigation,
// F-22 tap targets, F-20 address wrapping, F-29 skeleton role, F-32 repo link.
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, resolve } from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";
import { TEAM_BANNER } from "../components/Shell";
import { feedSentence } from "../lib/vault";
import { codeSentence, returnCode } from "../lib/market";

const WEB = resolve(__dirname, "..");
const read = (p: string) => readFileSync(join(WEB, p), "utf8");
const BANNED = [/at any block/i, /(saved|prevented) (a|the) liquidation/i, /anyone may press/i, /QIELend would call this loan/i];

function walk(dir: string, out: string[] = []): string[] {
  for (const name of readdirSync(dir)) {
    const full = join(dir, name);
    if (statSync(full).isDirectory()) walk(full, out);
    else if (/\.tsx?$/.test(name) && !name.endsWith(".test.ts")) out.push(full);
  }
  return out;
}

afterEach(() => { vi.unstubAllEnvs(); vi.resetModules(); });

describe("honest copy (F-8, F-24)", () => {
  it("no banned overclaim appears in app, components or features", () => {
    const files = ["app", "components", "features"].flatMap((d) => walk(join(WEB, d)));
    const hits = files.flatMap((f) => BANNED.filter((re) => re.test(readFileSync(f, "utf8"))).map((re) => `${f.replace(WEB + "/", "")} ${re}`));
    expect(hits).toEqual([]);
  });

  it("the landing h1 limits the rescue to a loan near the line", () => {
    const src = read("app/page.tsx");
    expect(src).toContain("when the loan nears the line and anyone presses Rescue");
    expect(src).toContain("No liquidation has fired on QIELend yet. Once a loan&apos;s health falls below 1.0, any stranger can liquidate it.");
  });

  it("the TEAM banner matches the stats under it", () => {
    expect(TEAM_BANNER).toContain("TEAM wallets are listed and labelled");
    expect(TEAM_BANNER).toContain("Counts are addresses, not people");
    expect(TEAM_BANNER).not.toContain("holding live debt, not people");
  });
});

describe("staged position default (F-23)", () => {
  it("ARMED_BORROWER falls back to the committed TEAM near-line borrower with no env", async () => {
    vi.stubEnv("NEXT_PUBLIC_ARMED_BORROWER", "");
    vi.resetModules();
    const { ARMED_BORROWER } = await import("../lib/config");
    expect(ARMED_BORROWER).toBe("0x85dc8944ED69055938B61a5b6478045Dffca47dF");
  });
});

describe("stale feed line where Rescue is pressed (F-19)", () => {
  it("says the feed is days old and that the pool agrees", () => {
    expect(feedSentence({ kind: "ok", feedAge: 106909, disagree: false })).toBe("The QIE/USD feed is 1.2 days old; the pool agrees, so the vault accepts it.");
    expect(feedSentence({ kind: "ok", feedAge: 106909, disagree: true })).toContain("the pool disagrees");
    expect(feedSentence(null)).toBeNull();
    expect(read("components/loan/LoanPage.tsx")).toContain("feedSentence(state.guard)");
    expect(read("components/DemoGuided.tsx")).toContain("SLOW_TEXT");
  });
});

describe("QIELend return codes before signing (F-14)", () => {
  it("decodes a nonzero uint return of mint, borrow and repay", () => {
    const three = `0x${"0".repeat(63)}3` as const;
    expect(returnCode("borrow", three)).toBe(3n);
    expect(returnCode("supply", `0x${"0".repeat(64)}`)).toBe(0n);
    expect(returnCode("approve", three)).toBeNull();
    expect(returnCode("borrow", "0x")).toBeNull();
    expect(codeSentence("Borrow", 3n)).toContain("COMPTROLLER_REJECTION");
    expect(codeSentence("Borrow", 3n)).toContain("Nothing was sent");
  });

  it("a cancelled step never stays active", () => {
    const src = read("components/BorrowFlow.tsx");
    expect(src).toContain('"cancelled"');
    expect(src).toContain("dryRunStep(step, from)");
  });
});

describe("navigation and layout (F-17, F-20, F-22, F-29, F-32)", () => {
  it("nav, logo, LinkButton and RescueList navigate without a full reload", () => {
    expect(read("components/Shell.tsx")).toContain('from "next/link"');
    expect(read("components/ui.tsx")).toMatch(/<Link href=\{href\}/);
    expect(read("components/RescueList.tsx")).toContain("router.push(");
    expect(read("components/RescueList.tsx")).not.toContain("window.location");
  });

  it("nav links are 44 px tap targets and address links wrap", () => {
    expect(read("components/Shell.tsx")).toContain("min-h-11");
    expect(read("components/ui.tsx").match(/break-all font-mono text-xs/g)?.length).toBe(2);
    expect(read("components/ui.tsx")).toContain('role="status" aria-busy="true"');
    expect(read("app/keeper/page.tsx")).toContain("REPO_URL");
  });
});
