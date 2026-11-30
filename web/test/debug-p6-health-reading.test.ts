// File: web/test/debug-p6-health-reading.test.ts
// F-2, C-4, C-6, F-7, F-34: an hf-0-with-debt preview is "unreadable", never health 0, and the gauge states position only.
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { encodeErrorResult } from "viem";
import { afterEach, describe, expect, it, vi } from "vitest";
import { kinVaultAbi } from "@shared/kinvault-abi";
import { publicClient } from "../lib/chain";
import { UNREADABLE_COPY, guardFailure, healthCell, healthReading, readGuard, readPreview, unreadableCause, type Preview } from "../lib/vault";
import { explainError } from "../lib/errors";
import { GAUGE_NOTE, HealthGauge, gaugeWords } from "../components/HealthGauge";
import { Harbour } from "../components/harbour";
import { copyFor, healthValue, loanStateFor } from "../components/loan/loanState";

const BORROWER = "0x85dc8944ED69055938B61a5b6478045Dffca47dF";
const sentinel: Preview = { hf: 0n, debt: 45_640n, repaid: 0n, tip: 0n, allowed: false, priceOk: false };

afterEach(() => vi.restoreAllMocks());

describe("previewRescue sentinel (F-2, C-4)", () => {
  it("readPreview flags [0, debt, 0, 0, false] as priceOk false", async () => {
    vi.spyOn(publicClient, "readContract").mockResolvedValue([0n, 45_640n, 0n, 0n, false] as never);
    const p = await readPreview(BORROWER);
    expect(p.priceOk).toBe(false);
  });

  it("a real reading keeps priceOk true", async () => {
    vi.spyOn(publicClient, "readContract").mockResolvedValue([1_128_000_000_000_000_000n, 45_640n, 1n, 0n, true] as never);
    expect((await readPreview(BORROWER)).priceOk).toBe(true);
  });

  it("healthReading distinguishes no loan, unreadable and the three positions", () => {
    expect(healthReading(2n ** 256n - 1n, 0n).kind).toBe("no-loan");
    expect(healthReading(0n, 45_640n).kind).toBe("unreadable");
    expect(healthReading(900_000_000_000_000_000n, 1n).kind).toBe("below-one");
    expect(healthReading(1_100_000_000_000_000_000n, 1n).kind).toBe("below-line");
    expect(healthReading(1_500_000_000_000_000_000n, 1n).kind).toBe("above-line");
  });

  it("says which case: price check refusing versus no QIE collateral", () => {
    const refused = guardFailure(explainError({ message: "execution reverted", data: encodeErrorResult({ abi: kinVaultAbi, errorName: "FeedStaleUncorroborated", args: [120000n, 1n, 2n] }) }));
    expect(refused.kind).toBe("refused");
    expect(UNREADABLE_COPY[unreadableCause(refused)]).toContain("The price check is refusing right now");
    expect(UNREADABLE_COPY[unreadableCause({ kind: "ok", feedAge: 100, disagree: false })]).toContain("no QIE collateral in QIELend");
    expect(guardFailure(explainError(new Error("fetch failed"))).kind).toBe("unknown");
    for (const text of Object.values(UNREADABLE_COPY)) expect(text).not.toMatch(/unhealthy/i);
  });

  it("readGuard maps a guard revert to refused", async () => {
    const data = encodeErrorResult({ abi: kinVaultAbi, errorName: "BadPool" });
    vi.spyOn(publicClient, "readContract").mockRejectedValue(Object.assign(new Error("execution reverted"), { data }));
    expect((await readGuard()).kind).toBe("refused");
  });

  it("the loan page draws no number for the sentinel and shows the plain reason", () => {
    const pledge = { backer: "0x0000000000000000000000000000000000000000" as const, amount: 0n, expiry: 0, lastRescue: 0, active: false };
    const reading = { preview: sentinel, pledge, record: { rescued: 0, released: 0, repaid: 0n }, params: null, guard: { kind: "refused" as const, reason: explainError(new Error("BadPool")) }, dry: null, nowSeconds: 1 };
    expect(loanStateFor(reading)).toBe("unreadable");
    expect(healthValue(sentinel, null)).toBeNull();
    expect(copyFor("unreadable", reading).detail).toContain("The price check is refusing right now");
    const html = renderToStaticMarkup(createElement(Harbour, { mode: "loan", label: "The loan with no health shown.", loans: [{ address: BORROWER, hf: healthValue(sentinel, null), rope: "none" }] }));
    expect(html).not.toContain('role="meter"');
    expect(html).not.toMatch(/0\.00|unhealthy/);
  });

  it("the pledge page health cell never prints 0 for the sentinel", () => {
    expect(healthCell(sentinel, { kind: "ok", feedAge: 1, disagree: false })).toBe("not shown: no QIE collateral in QIELend");
    expect(healthCell(sentinel, { kind: "refused", reason: explainError(new Error("BadFeed")) })).toContain("price check is refusing");
  });
});

describe("gauge wording (F-7, C-6, F-34)", () => {
  it("above the line it does not say Healthy or not allowed", () => {
    const html = renderToStaticMarkup(createElement(HealthGauge, { hf: 1.5 }));
    expect(html).not.toMatch(/Healthy|not allowed/);
    expect(gaugeWords(1.5)).toBe("Above the 1.25 rescue line");
  });

  it("under the line it does not say who may press", () => {
    const html = renderToStaticMarkup(createElement(HealthGauge, { hf: 1.1 }));
    expect(html).not.toMatch(/anyone may press/i);
    expect(html).toContain("Under the 1.25 rescue line");
  });

  it("under 1.0 it names the guarded price, never QIELend's own view", () => {
    const html = renderToStaticMarkup(createElement(HealthGauge, { hf: 0.9 }));
    expect(html).not.toMatch(/QIELend would call/);
    expect(gaugeWords(0.9)).toBe("Under 1.0 on the guarded price");
    expect(GAUGE_NOTE).toContain("not QIELend's own liquidity check");
    expect(html).toContain("guarded price");
  });

  it("draws the line values it is given (read from the vault)", () => {
    const html = renderToStaticMarkup(createElement(HealthGauge, { hf: 1.3, trigger: 1.3, target: 1.6 }));
    expect(html).toContain("1.6 target");
    expect(html).toContain("Above the 1.3 rescue line");
  });
});
