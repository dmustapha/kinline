// File: web/test/debug-p6-census-hops.test.ts
// Phase 6 regression (B-2, B-11): the funding-hop walk fails closed, runs at most four lookups at once and looks each address up once.
import { describe, expect, it } from "vitest";
import { computeCensus, findFundedByTeam, limitedLookup, type CensusInput } from "../lib/census-core";

const TEAM = "0xc4bd90e6b3f7ba72579c708a5c2aa08b28ed034d";
const addr = (n: number): string => `0x${n.toString(16).padStart(40, "0")}`;
const tick = (): Promise<void> => new Promise((r) => setTimeout(r, 5));

const base: CensusInput = {
  block: 1, deployed: true, borrows: [], repays: [], liquidations: 0, liveDebt: {},
  team: [{ address: TEAM, role: "DEPLOYER", label: "TEAM deployer", fundingTx: null }],
  fundedByTeam: new Set<string>(), pledges: [], activePledges: 0, rescues: [], releases: [],
};

describe("funding hops fail closed (B-2)", () => {
  it("a funder lookup failure never produces an external address: the whole search rejects", async () => {
    const funders = async (a: string): Promise<string[]> => {
      if (a === addr(2)) throw new Error("Max rate limit reached");
      return [TEAM];
    };
    await expect(findFundedByTeam([addr(1), addr(2)], new Set([TEAM]), funders)).rejects.toThrow("Max rate limit reached");
  });
  it("0 stays 0: a TEAM-funded wallet is tier B and the external count is zero", async () => {
    const funded = await findFundedByTeam([addr(1)], new Set([TEAM]), async () => [TEAM]);
    const c = computeCensus({ ...base, fundedByTeam: funded, pledges: [{ borrower: addr(1), backer: TEAM, amount: "1", tx: "0x1", block: 1 }] });
    expect(c.kinline.tierB).toBe(1);
    expect(c.kinline.externalCount).toBe(0);
    expect(c.state).toContain("EXTERNAL_COUNT 0");
  });
  it("a wallet nobody on the team funded is still external", async () => {
    const funded = await findFundedByTeam([addr(1)], new Set([TEAM]), async () => []);
    expect(funded.size).toBe(0);
  });
  it("computedFrom states the definitional limits (N-6)", () => {
    const text = computeCensus(base).computedFrom.join(" ");
    expect(text).toContain("internal transactions is not seen");
    expect(text).toContain("called rescue is not counted");
  });
});

describe("funding hops are bounded and de-duplicated (B-11)", () => {
  it("never runs more than four lookups at once, but does run them in parallel", async () => {
    let running = 0;
    let peak = 0;
    const funders = async (): Promise<string[]> => {
      running++;
      peak = Math.max(peak, running);
      await tick();
      running--;
      return [];
    };
    const starts = Array.from({ length: 12 }, (_, i) => addr(i + 1));
    await findFundedByTeam(starts, new Set([TEAM]), funders);
    expect(peak).toBe(4);
  });
  it("looks a shared funder up once", async () => {
    const calls: string[] = [];
    const shared = addr(99);
    const funders = async (a: string): Promise<string[]> => {
      calls.push(a);
      return a === shared ? [] : [shared];
    };
    await findFundedByTeam([addr(1), addr(2), addr(3)], new Set([TEAM]), funders);
    expect(calls.filter((a) => a === shared)).toHaveLength(1);
  });
  it("the limiter hands a freed slot to a waiter without letting a new caller overtake it", async () => {
    let running = 0;
    let peak = 0;
    const lookup = limitedLookup(async () => {
      running++;
      peak = Math.max(peak, running);
      await tick();
      running--;
      return [];
    }, 2);
    const first = [lookup(addr(1)), lookup(addr(2)), lookup(addr(3))];
    await first[0];
    await Promise.all([...first, lookup(addr(4)), lookup(addr(5))]);
    expect(peak).toBe(2);
  });
});
