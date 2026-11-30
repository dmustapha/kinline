// File: web/test/debug-p6-demo-copy.test.ts
// F-1, F-3, F-8, F-23: the presenter's spoken lines and the step 5 preview sentence.
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { demoSay } from "../components/DemoGuided";
import { previewSentence, type Preview, type VaultParams } from "../lib/vault";

const SRC = readFileSync(resolve(__dirname, "../components/DemoGuided.tsx"), "utf8");
const PARAMS: VaultParams = { triggerHf: 1_250_000_000_000_000_000n, targetHf: 1_600_000_000_000_000_000n, cooldown: 3600n, tipBps: 500n };
const base: Preview = { hf: 1_100_000_000_000_000_000n, debt: 45_640n, repaid: 20_000n, tip: 1_000n, allowed: true, priceOk: true };

describe("demo script copy (F-1, F-8)", () => {
  it("step 6 names the cooldown, never a healthy refusal (PD-6)", () => {
    const six = demoSay("1 hour")[6];
    expect(six).toMatch(/cooldown/i);
    expect(six).not.toMatch(/healthy/i);
    expect(six).toContain("1 hour cooldown");
  });

  it("the source no longer carries the old healthy line or the 'at any block' claim", () => {
    expect(SRC).not.toMatch(/because the loan is healthy/i);
    expect(SRC).not.toMatch(/at any block/i);
  });

  it("step 1 says liquidation needs a crossed line and claims no users or prevention", () => {
    const one = demoSay()[1];
    expect(one).toContain("health falls below 1.0, any stranger can liquidate it");
    expect(one).not.toMatch(/at any block|prevented|saved|users/i);
  });

  it("the staged-position banner is plain language, not an env variable name (F-23)", () => {
    expect(SRC).not.toContain("NEXT_PUBLIC_ARMED_BORROWER");
  });
});

describe("step 5 preview sentence (F-3)", () => {
  it("is absent when a rescue is not allowed", () => {
    expect(previewSentence({ ...base, allowed: false, repaid: 0n }, PARAMS)).toBeNull();
    expect(previewSentence(null, PARAMS)).toBeNull();
  });

  it("is absent when the health is the unreadable sentinel", () => {
    expect(previewSentence({ ...base, hf: 0n, priceOk: false }, PARAMS)).toBeNull();
  });

  it("reads the target from the vault, not a hardcoded 1.5", () => {
    const s = previewSentence(base, PARAMS);
    expect(s).toContain("Repay about 0.02 QUSDC");
    expect(s).toContain("to about 1.6");
    expect(s).not.toContain("1.5");
  });
});
