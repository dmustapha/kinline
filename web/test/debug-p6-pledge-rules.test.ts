// File: web/test/debug-p6-pledge-rules.test.ts
// F-9 (NotActive wording), F-10 (pre-check before approve), F-11 and F-15 (amount validator), F-18 (rule numbers).
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { copyFor, explainError } from "../lib/errors";
import { validateAmount } from "../lib/format";
import { copyRules, precheckPledge, reasonFor, type PledgeView } from "../lib/vault";

const ME = "0x981f7De16Bee1F6297fa36d751f62D455D599190";
const OTHER = "0x61bB0A6C8818362d9Fe52d5A4bf54e8aC1C20F09";
const NOW = 1_800_000_000;
const none: PledgeView = { backer: "0x0000000000000000000000000000000000000000", amount: 0n, expiry: 0, lastRescue: 0, active: false };
const notActive = { name: "NotActive", title: "Pledge not active", body: "This pledge is not active yet.", detail: "" };

describe("NotActive says which pledge (F-9)", () => {
  it("no pledge (released or fully spent) is not 'not active yet'", () => {
    const r = reasonFor(none, notActive, NOW);
    expect(r?.body).toBe("There is no pledge for this address right now, so there is nothing for a rescue to spend.");
    expect(r?.body).not.toMatch(/yet/);
  });

  it("a pending pledge says it waits for activation; an expired one says refund", () => {
    expect(reasonFor({ ...none, amount: 5n, backer: ME, expiry: NOW + 10 }, notActive, NOW)?.body).toMatch(/waiting for activation/);
    expect(reasonFor({ ...none, amount: 5n, backer: ME, expiry: NOW - 10 }, notActive, NOW)?.body).toMatch(/expired/);
  });

  it("leaves every other refusal unchanged", () => {
    const cooldown = { ...notActive, name: "Cooldown", body: "x" };
    expect(reasonFor(none, cooldown, NOW)).toBe(cooldown);
  });
});

describe("pledge pre-check before the approve (F-10)", () => {
  const input = { cap: 5_500_000n, minPledge: 50_000n, pledge: none };
  it("refuses below the minimum with the vault's own number", () => {
    const r = precheckPledge(input, 10_000n, ME);
    expect(r?.name).toBe("BelowMin");
    expect(r?.body).toContain("0.05 QUSDC");
  });
  it("refuses over the cap, counting what is already pledged", () => {
    expect(precheckPledge(input, 6_000_000n, ME)?.name).toBe("OverCap");
    expect(precheckPledge({ ...input, pledge: { ...none, amount: 5_000_000n, backer: ME } }, 600_000n, ME)?.name).toBe("OverCap");
  });
  it("refuses a second backer", () => {
    expect(precheckPledge({ ...input, pledge: { ...none, amount: 100_000n, backer: OTHER } }, 100_000n, ME)?.name).toBe("WrongBacker");
  });
  it("lets a valid pledge through", () => {
    expect(precheckPledge(input, 100_000n, ME)).toBeNull();
    expect(precheckPledge({ ...input, pledge: { ...none, amount: 100_000n, backer: ME.toLowerCase() as `0x${string}` } }, 100_000n, ME)).toBeNull();
  });
});

describe("amount validator (F-11, F-15)", () => {
  it("names each bad input instead of doing nothing", () => {
    expect(validateAmount("", 6)).toEqual({ ok: false, message: "Type an amount." });
    expect(validateAmount("abc", 6)).toMatchObject({ ok: false, message: expect.stringContaining("That is not a number") });
    expect(validateAmount("1e3", 18).ok).toBe(false);
    expect(validateAmount("0x10", 18).ok).toBe(false);
    expect(validateAmount("0", 6)).toEqual({ ok: false, message: "Type an amount above zero." });
    expect(validateAmount("0.1234567", 6).ok).toBe(false);
  });
  it("accepts plain decimals, trimmed", () => {
    expect(validateAmount(" 0.10 ", 6)).toEqual({ ok: true, raw: 100_000n });
    expect(validateAmount("2", 18)).toEqual({ ok: true, raw: 2_000_000_000_000_000_000n });
  });
  it("the pledge and borrow screens use it and disable the button on a bad amount", () => {
    const pledge = readFileSync(resolve(__dirname, "../components/loan/BackSeatForm.tsx"), "utf8");
    const borrow = readFileSync(resolve(__dirname, "../components/BorrowFlow.tsx"), "utf8");
    expect(pledge).toContain("validateAmount(");
    expect(pledge).toMatch(/disabled=\{!giftAck \|\| !amount\.ok \|\| busy\}/);
    expect(borrow).toContain("validateAmount(qieText, 18)");
    expect(borrow).not.toContain("Number(qieText)");
  });
});

describe("rule numbers come from the vault when read (F-18)", () => {
  it("copy uses the read numbers and keeps today's defaults otherwise", () => {
    expect(copyFor("BelowMin", undefined, { minPledge: "0.07" }).body).toBe("The smallest pledge is 0.07 QUSDC.");
    expect(copyFor("Healthy", [1_500_000_000_000_000_000n], { trigger: "1.3" }).body).toContain("below 1.3.");
    expect(copyFor("BelowMin", undefined).body).toBe("The smallest pledge is 0.05 QUSDC.");
    const rules = copyRules({ triggerHf: 1_250_000_000_000_000_000n, targetHf: 1_500_000_000_000_000_000n, cooldown: 3600n, tipBps: 500n, minPledge: 50_000n });
    expect(rules).toEqual({ trigger: "1.25", minPledge: "0.05" });
    expect(explainError(new Error("execution reverted: BelowMin()"), { minPledge: "0.06" }).body).toContain("0.06");
  });
});
