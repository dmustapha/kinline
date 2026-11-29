// File: web/lib/engine/cap.ts
// Position Engine (L2): pure advice. It never enforces anything; QIELend's comptroller is the only on-chain enforcement.
// Rule: the safe borrow is SAFE_FRACTION of the maximum the collateral allows at the worse-of price, so the loan
// starts with room to spare. The danger price is where QIELend would call the loan unhealthy (health 1.0).

export const SAFE_FRACTION = 0.6;
export const RESCUE_TRIGGER = 1.25;

export interface CapInput {
  qieIn: number;
  collateralFactor: number;
  priceUsd: number;
  existingDebtUsd: number;
  poolCashUsd: number;
}

export interface CapAdvice {
  collateralUsd: number;
  maxBorrowUsd: number;
  safeBorrowUsd: number;
  safeBorrowRaw: bigint;
  healthAtSafe: number;
  dangerPriceUsd: number;
  rescuePriceUsd: number;
  limitedBy: "collateral" | "pool" | "none";
}

export function adviseCap(input: CapInput): CapAdvice {
  const collateralUsd = Math.max(0, input.qieIn) * Math.max(0, input.priceUsd);
  const byCollateral = Math.max(0, collateralUsd * input.collateralFactor - input.existingDebtUsd);
  const maxBorrowUsd = Math.min(byCollateral, Math.max(0, input.poolCashUsd));
  const safeBorrowUsd = maxBorrowUsd * SAFE_FRACTION;
  const totalDebt = input.existingDebtUsd + safeBorrowUsd;
  const healthAtSafe = totalDebt === 0 ? Number.POSITIVE_INFINITY : (collateralUsd * input.collateralFactor) / totalDebt;
  const perQie = input.qieIn * input.collateralFactor;
  const dangerPriceUsd = perQie === 0 ? 0 : totalDebt / perQie;
  return {
    collateralUsd,
    maxBorrowUsd,
    safeBorrowUsd,
    safeBorrowRaw: BigInt(Math.floor(safeBorrowUsd * 1e6)),
    healthAtSafe,
    dangerPriceUsd,
    rescuePriceUsd: dangerPriceUsd * RESCUE_TRIGGER,
    limitedBy: maxBorrowUsd === 0 ? "none" : maxBorrowUsd === byCollateral ? "collateral" : "pool",
  };
}

/** Health of a loan at a given price, as QIELend computes it: collateral value times the factor over the debt. */
export function healthAt(qieCollateral: number, priceUsd: number, collateralFactor: number, debtUsd: number): number {
  return debtUsd === 0 ? Number.POSITIVE_INFINITY : (qieCollateral * priceUsd * collateralFactor) / debtUsd;
}
