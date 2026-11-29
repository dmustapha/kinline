// File: web/test/integration.live.test.ts
// Read-only integration against live QIE mainnet (RPC, Blockscout, QIELend API). No key, no transaction.
// Run: pnpm --filter @kinline/web test:live   (skipped unless RUN_LIVE=1)
import { describe, expect, it } from "vitest";
import { getCensus } from "../lib/census";
import { readMarket, readPosition } from "../lib/market";
import { readPrices } from "../lib/prices";

const live = process.env.RUN_LIVE === "1" ? describe : describe.skip;

live("live mainnet reads", () => {
  it("market state matches the claims snapshot", async () => {
    const m = await readMarket();
    expect(m.collateralFactor).toBe(0.5);
    expect(m.cashUsd).toBeGreaterThan(100);
  });
  it("prices are sane and the feed is old", async () => {
    const p = await readPrices();
    expect(p.feedUsd).toBeGreaterThan(0.05);
    expect(p.poolUsd).toBeGreaterThan(0.05);
    expect(p.worseUsd).toBeLessThanOrEqual(Math.min(p.feedUsd, p.poolUsd));
    expect(p.gapBps).toBeLessThan(1000);
  });
  it("the live borrower still holds debt", async () => {
    const pos = await readPosition("0x8CdA928514D6F03A2F3B6d0c592bd45C92218300");
    expect(pos.debt).toBeGreaterThan(0n);
  });
  it("the census recomputes the market counts from logs", async () => {
    const { census } = await getCensus();
    expect(census.market.everBorrowed).toBeGreaterThanOrEqual(14);
    expect(census.market.liquidationsEver).toBe(0);
    expect(census.kinline.externalCount).toBe(0);
  }, 120_000);
});
