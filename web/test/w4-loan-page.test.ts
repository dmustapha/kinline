// File: web/test/w4-loan-page.test.ts
// W4: the loan page state machine (one state per chain reading, IA.md table), the pinned honesty strings it carries, the
// Tape's recorded entries, the recorded frames' sources, and the old routes' redirects.
import { readFileSync, readdirSync } from "node:fs";
import { join, resolve } from "node:path";
import { describe, expect, it } from "vitest";
import config from "../next.config";
import { copyFor, loanStateFor, rescueOffReason, type LoanReading } from "../components/loan/loanState";
import { mergeTape, recordedEntries } from "../components/loan/tape";
import { RECORDED_LABEL, recordedSet } from "../components/loan/recorded";
import { loanLink } from "../components/loan/ShareAction";
import { explainError } from "../lib/errors";

const WEB = resolve(__dirname, "..");
const NEAR = "0x85dc8944ED69055938B61a5b6478045Dffca47dF";
const STRANGER = "0x8cda928514d6f03a2f3b6d0c592bd45c92218300";
const E18 = 10n ** 18n;
const hf = (x: number) => BigInt(Math.round(x * 1000)) * (E18 / 1000n);
const NOW = 1_800_000_000;
const PARAMS = { triggerHf: hf(1.25), targetHf: hf(1.5), cooldown: 3600n, tipBps: 500n, minPledge: 50_000n };
const NO_PLEDGE = { backer: "0x0000000000000000000000000000000000000000" as const, amount: 0n, expiry: 0, lastRescue: 0, active: false };
const ACTIVE = { backer: "0x981f7De16Bee1F6297fa36d751f62D455D599190" as const, amount: 80_000n, expiry: NOW + 86_400, lastRescue: 0, active: true };

function reading(over: Partial<LoanReading> & { h?: number; debt?: bigint; allowed?: boolean } = {}): LoanReading {
  const { h = 1.13, debt = 59_700n, allowed = false, ...rest } = over;
  return {
    preview: { hf: hf(h), debt, repaid: 45_640n, tip: 2_282n, allowed, priceOk: true },
    pledge: NO_PLEDGE, record: { rescued: 0, released: 0, repaid: 0n }, params: PARAMS, guard: { kind: "ok", feedAge: 100, disagree: false },
    dry: { ok: false, reason: null }, nowSeconds: NOW, ...rest,
  };
}

describe("loan page state machine (IA.md)", () => {
  it("names the stranger's true next action on an unbacked loan under the line", () => {
    const r = reading();
    expect(loanStateFor(r)).toBe("unbacked-under");
    expect(copyFor("unbacked-under", r)).toMatchObject({ lead: "Under the 1.25 rescue line,", turn: "and nobody has backed it." });
    expect(rescueOffReason("unbacked-under", r)).toBe("A rescue needs a pledge to spend. Nobody has backed this loan.");
  });
  it("covers every chain state with exactly one key", () => {
    expect(loanStateFor(reading({ h: 1.6 }))).toBe("unbacked-above");
    expect(loanStateFor(reading({ debt: 0n, preview: { hf: 2n ** 256n - 1n, debt: 0n, repaid: 0n, tip: 0n, allowed: false, priceOk: true } }))).toBe("no-loan");
    expect(loanStateFor(reading({ pledge: { ...ACTIVE, active: false } }))).toBe("pending");
    expect(loanStateFor(reading({ h: 1.4, pledge: ACTIVE }))).toBe("watch");
    expect(loanStateFor(reading({ pledge: ACTIVE, allowed: true, dry: { ok: true, reason: null } }))).toBe("armed");
    expect(loanStateFor(reading({ pledge: ACTIVE, allowed: true, dry: { ok: false, reason: explainError(new Error("RepayFailed")) } }))).toBe("refused");
    expect(loanStateFor(reading({ h: 1.5, pledge: { ...ACTIVE, lastRescue: NOW - 60 } }))).toBe("cooldown");
    expect(loanStateFor(reading({ h: 1.5, pledge: { ...ACTIVE, lastRescue: NOW - 7200 } }))).toBe("healthy-after");
    expect(loanStateFor(reading({ debt: 0n, pledge: ACTIVE, preview: { hf: 2n ** 256n - 1n, debt: 0n, repaid: 0n, tip: 0n, allowed: false, priceOk: true } }))).toBe("release");
    expect(loanStateFor(reading({ debt: 0n, pledge: { ...ACTIVE, expiry: NOW - 1 }, preview: { hf: 2n ** 256n - 1n, debt: 0n, repaid: 0n, tip: 0n, allowed: false, priceOk: true } }))).toBe("refund");
    expect(loanStateFor(reading({ preview: { hf: 0n, debt: 1n, repaid: 0n, tip: 0n, allowed: false, priceOk: false } }))).toBe("unreadable");
  });
  it("keeps the chain's own refusal wording (Cooldown, Healthy) verbatim", () => {
    const cooled = reading({ h: 1.5, pledge: { ...ACTIVE, lastRescue: NOW - 60 } });
    expect(copyFor("cooldown", cooled).lead).toBe("A rescue just happened. Try again in 59 minutes.");
    const healthy = reading({ h: 1.5, pledge: { ...ACTIVE, lastRescue: NOW - 7200 } });
    expect(copyFor("healthy-after", healthy).lead).toBe("This loan is healthy (1.5). A rescue is only allowed below 1.25.");
  });
  it("the backer seat carries the PD-8 sentence verbatim, ticked before the button wakes", () => {
    const src = readFileSync(join(WEB, "components/loan/BackSeatForm.tsx"), "utf8");
    expect(src).toContain("I understand this is a gift, not a loan or a deposit. I have no claim on their collateral, and they may never repay.");
    expect(src).toMatch(/disabled=\{!giftAck \|\| !amount\.ok \|\| busy\}/);
    expect(src).toContain("precheckPledge(");
    expect(src).toContain("Nothing was sent; your wallet was not opened.");
  });
  it("shipped copy under components/loan and app/loan has no em dash", () => {
    const dirs = [join(WEB, "components/loan"), join(WEB, "app/loan/[addr]")];
    for (const d of dirs) for (const f of readdirSync(d)) expect(readFileSync(join(d, f), "utf8")).not.toMatch(/—/);
  });
});

describe("the Tape and the recorded frames use real records only", () => {
  it("adds recorded TEAM steps only to our own loan, marked recorded", () => {
    expect(recordedEntries(STRANGER)).toEqual([]);
    const near = recordedEntries(NEAR);
    expect(near.length).toBeGreaterThan(0);
    expect(near.every((e) => e.recorded)).toBe(true);
    expect(near.map((e) => e.stamp?.text)).toEqual(expect.arrayContaining(["Cooldown", "Healthy"]));
  });
  it("never repeats a logged transaction and reads oldest first", () => {
    const logged = recordedEntries(NEAR).filter((e) => e.tx).slice(0, 1).map((e) => ({ ...e, recorded: false }));
    const tape = mergeTape(logged, NEAR);
    expect(tape.filter((e) => e.tx === logged[0]?.tx)).toHaveLength(1);
    expect(tape.map((e) => e.block)).toEqual([...tape.map((e) => e.block)].sort((a, b) => a - b));
  });
  it("frames come from evidence: 0.08 = 0.04564 + 0.002282 + 0.032078, and say they are recorded", () => {
    const rec = recordedSet();
    expect(rec).not.toBeNull();
    expect(rec?.armed).toMatchObject({ repaid: "0.04564", tip: "0.002282", pledge: "0.08" });
    expect(rec?.released.home).toBe("0.032078");
    expect(rec?.refused.healthyText).toMatch(/^This loan is healthy \(1\.49\)\. A rescue is only allowed below 1\.25\.$/);
    expect(RECORDED_LABEL).toBe("Recorded from our own TEAM loan at the blocks shown");
  });
});

describe("old routes land on the loan page", () => {
  it("redirects /rescue, /back and the pledge invite link", async () => {
    const rules = await config.redirects!();
    const find = (source: string, hasQuery = false) => rules.find((r) => r.source === source && Boolean(r.has) === hasQuery);
    expect(find("/rescue/:addr")?.destination).toBe("/loan/:addr");
    expect(find("/back/:addr")?.destination).toBe("/loan/:addr#back");
    expect(find("/app/pledge", true)?.destination).toBe("/loan/:borrower#back");
    expect(find("/app/pledge")?.destination).toBe("/loans?filter=backable");
    expect(loanLink("https://kinline-eta.vercel.app/", NEAR)).toBe(`https://kinline-eta.vercel.app/loan/${NEAR}#back`);
  });
});
