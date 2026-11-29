// File: web/test/cap.test.ts
import { describe, expect, it } from "vitest";
import { adviseCap, healthAt, SAFE_FRACTION } from "../lib/engine/cap";
import { fallbackSteps, onlyOfficialTargets, stepTookEffect } from "../lib/engine/steps";
import { gapBps, worseOf } from "../lib/prices";

describe("position engine (L2 advice)", () => {
  it("caps the loan at 60 percent of the maximum and prices the danger line", () => {
    const a = adviseCap({ qieIn: 2, collateralFactor: 0.5, priceUsd: 0.1685, existingDebtUsd: 0, poolCashUsd: 4012 });
    expect(a.maxBorrowUsd).toBeCloseTo(0.1685, 6);
    expect(a.safeBorrowUsd).toBeCloseTo(0.1685 * SAFE_FRACTION, 6);
    expect(a.healthAtSafe).toBeCloseTo(1 / SAFE_FRACTION, 6);
    expect(a.dangerPriceUsd).toBeCloseTo((0.1685 * SAFE_FRACTION) / (2 * 0.5), 6);
    expect(a.rescuePriceUsd).toBeCloseTo(a.dangerPriceUsd * 1.25, 6);
    expect(a.limitedBy).toBe("collateral");
  });
  it("respects pool cash and existing debt", () => {
    expect(adviseCap({ qieIn: 1000, collateralFactor: 0.5, priceUsd: 1, existingDebtUsd: 0, poolCashUsd: 10 }).limitedBy).toBe("pool");
    expect(adviseCap({ qieIn: 1, collateralFactor: 0.5, priceUsd: 1, existingDebtUsd: 0.5, poolCashUsd: 10 }).maxBorrowUsd).toBe(0);
  });
  it("returns no advice for zero collateral", () => {
    const a = adviseCap({ qieIn: 0, collateralFactor: 0.5, priceUsd: 0.17, existingDebtUsd: 0, poolCashUsd: 100 });
    expect(a.safeBorrowRaw).toBe(0n);
    expect(a.limitedBy).toBe("none");
  });
  it("health follows QIELend's formula", () => {
    expect(healthAt(3, 0.17, 0.5, 0.214)).toBeCloseTo((3 * 0.17 * 0.5) / 0.214, 9);
  });
  it("worse-of price and the feed to pool gap", () => {
    expect(worseOf(0.16965346, 0.168544)).toBe(0.168544);
    expect(gapBps(0.16965346, 0.168544250673)).toBe(65);
  });
});

describe("borrow steps", () => {
  it("builds the five calls from ABIs with the official addresses", () => {
    const steps = fallbackSteps("2", "0.1");
    expect(steps.map((s) => s.id)).toEqual(["wrap", "approve", "supply", "enter", "borrow"]);
    expect(steps[0]?.to).toBe("0x0087904D95BEe9E5F24dc8852804b547981A9139");
    expect(steps[0]?.value).toBe(2n * 10n ** 18n);
    expect(steps[0]?.data).toBe("0xd0e30db0");
    expect(steps[4]?.to).toBe("0x3EcD3b3fa22Cc251301BA78F4Ba014f78B6FE542");
    expect(steps[4]?.data.startsWith("0xc5ebeaec")).toBe(true);
  });
  it("refuses a builder step that targets a contract outside the official set", () => {
    expect(onlyOfficialTargets(fallbackSteps("2", "0.1"))).toBe(true);
    expect(onlyOfficialTargets([{ to: "0x0000000000000000000000000000000000000bad" }])).toBe(false);
  });
  it("judges a step by what changed, not by the receipt", () => {
    expect(stepTookEffect("borrow", { debt: 0n, supplied: 5n }, { debt: 0n, supplied: 5n })).toBe(false);
    expect(stepTookEffect("borrow", { debt: 0n, supplied: 5n }, { debt: 100n, supplied: 5n })).toBe(true);
    expect(stepTookEffect("supply", { debt: 0n, supplied: 0n }, { debt: 0n, supplied: 9n })).toBe(true);
  });
});
