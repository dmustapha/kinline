// File: web/test/census-core.test.ts
import { describe, expect, it } from "vitest";
import { assertTeamDisjoint, computeCensus, findFundedByTeam, outsideUserLine, type CensusInput } from "../lib/census-core";
import { claimValue } from "../lib/claims";

const TEAM = "0xc4bd90e6b3f7ba72579c708a5c2aa08b28ed034d";
const A = "0x00000000000000000000000000000000000000a1";
const B = "0x00000000000000000000000000000000000000b2";
const C = "0x00000000000000000000000000000000000000c3";

const base: CensusInput = {
  block: 100, deployed: true, borrows: [], repays: [], liquidations: 0, liveDebt: {},
  team: [{ address: TEAM, role: "DEPLOYER", label: "TEAM deployer", fundingTx: null }],
  fundedByTeam: new Set<string>(), pledges: [], activePledges: 0, rescues: [], releases: [],
};

describe("census tiers", () => {
  it("reports zero external when nobody outside the team used the vault", () => {
    const c = computeCensus({ ...base, pledges: [{ borrower: TEAM, backer: TEAM, amount: "100000", tx: "0x1", block: 1 }] });
    expect(c.kinline.externalCount).toBe(0);
    expect(c.state).toContain("EXTERNAL_COUNT 0");
    expect(c.state).toContain("TEAM_LABELLED");
    expect(c.headline).toContain("0 are outside.");
    expect(c.headline).not.toContain("Outside addresses that acted");
  });
  it("an outside borrower who was backed and rescued is outside but did not act, and the headline says so in grammar", () => {
    const c = computeCensus({
      ...base,
      pledges: [{ borrower: C, backer: TEAM, amount: "1", tx: "0x1", block: 1 }],
      rescues: [{ borrower: C, caller: TEAM, repaid: "1", tip: "0", debtAfter: "0", tx: "0x2", block: 2 }],
    });
    expect(c.kinline.externalCount).toBe(1);
    expect(c.kinline.externalActed).toBe(0);
    expect(c.kinline.externalRescued).toBe(1);
    expect(c.headline).toContain("2 addresses appear in Kinline so far: 1 is our own team wallet, 0 were funded by us, and 1 is outside.");
    expect(c.headline).toContain("Outside addresses that acted: 0. Outside borrowers rescued: 1.");
    expect(c.headline).not.toMatch(/1 are /);
    expect(outsideUserLine(c.kinline)).toBe("First outside user: not yet. 1 outside borrower was backed without acting (1 rescued), so not counted as a user.");
  });
  it("an outside backer or a borrower who declines counts as having acted", () => {
    const c = computeCensus({
      ...base,
      pledges: [{ borrower: TEAM, backer: A, amount: "1", tx: "0x1", block: 1 }, { borrower: B, backer: TEAM, amount: "1", tx: "0x2", block: 2 }],
      releases: [{ borrower: B, backer: TEAM, amount: "1", why: "declined", tx: "0x3", block: 3 }],
    });
    expect(c.kinline.externalCount).toBe(2);
    expect(c.kinline.externalActed).toBe(2);
    expect(c.kinline.externalRescued).toBe(0);
    expect(outsideUserLine(c.kinline)).toBe("2 outside addresses have acted in Kinline, listed on the evidence page.");
  });
  it("tiers A, B and C are separate and funding hops are labelled", () => {
    const c = computeCensus({ ...base, fundedByTeam: new Set([B]), pledges: [{ borrower: TEAM, backer: A, amount: "1", tx: "0x1", block: 1 }, { borrower: B, backer: C, amount: "1", tx: "0x2", block: 2 }] });
    expect(c.kinline.tierA).toBe(1);
    expect(c.kinline.tierB).toBe(1);
    expect(c.external.sort()).toEqual([A, C].sort());
    expect(assertTeamDisjoint(c)).toBeNull();
  });
  it("never counts market borrowers as Kinline users", () => {
    const c = computeCensus({ ...base, borrows: [{ borrower: A, tx: "0x1", block: 1 }, { borrower: B, tx: "0x2", block: 2 }], liveDebt: { [A]: 5n, [B]: 0n } });
    expect(c.market.everBorrowed).toBe(2);
    expect(c.market.liveDebtNow).toBe(1);
    expect(c.kinline.participants).toHaveLength(0);
    expect(c.headline).toContain("market, not Kinline users");
  });
  it("says so plainly when the vault is not deployed", () => {
    expect(computeCensus({ ...base, deployed: false }).headline).toContain("not deployed on mainnet yet");
  });
  it("counts third-party repays by payer different from borrower", () => {
    const c = computeCensus({ ...base, repays: [{ payer: A, borrower: A, tx: "0x1" }, { payer: TEAM, borrower: A, tx: "0x2" }] });
    expect(c.market.thirdPartyRepays).toBe(1);
  });
  it("walks funding two hops and stops there", async () => {
    const graph: Record<string, string[]> = { [A]: [B], [B]: [TEAM], [C]: [A] };
    const funded = await findFundedByTeam([A, C], new Set([TEAM]), async (x) => graph[x] ?? []);
    expect(funded.has(A)).toBe(true);
    expect(funded.has(C)).toBe(false);
  });
  it("the committed claims snapshot carries the corrected figures, not the old 13, 60 or 0 of 60", () => {
    expect(claimValue("borrowers-ever")).toBe("16");
    expect(claimValue("repays-total")).toBe("50");
    expect(claimValue("repays-third-party")).toBe("2");
    expect(claimValue("liquidations-ever")).toBe("0");
  });
});
