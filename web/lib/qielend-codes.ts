// File: web/lib/qielend-codes.ts (moved from web/features/status-truth/codes.ts by wire W-5: lib/market.ts depends on it, so it must survive deleting the status-truth feature)
// Decoder tables for QIELend (a Compound V2 fork). The market answers failures with a return code and a
// `Failure(error, info, detail)` event instead of reverting, so a mined transaction can still have done nothing.
// Source: Compound V2 ErrorReporter.sol (Error enum, ComptrollerErrorReporter detail codes, FailureInfo subset).
// Numbers outside the tables print as plain numbers; nothing is guessed.

export const COMPOUND_ERROR: Readonly<Record<number, string>> = {
  0: "NO_ERROR",
  1: "UNAUTHORIZED",
  2: "BAD_INPUT",
  3: "COMPTROLLER_REJECTION",
  4: "COMPTROLLER_CALCULATION_ERROR",
  5: "INTEREST_RATE_MODEL_ERROR",
  6: "INVALID_ACCOUNT_PAIR",
  7: "INVALID_CLOSE_AMOUNT_REQUESTED",
  8: "INVALID_COLLATERAL_FACTOR",
  9: "MATH_ERROR",
  10: "MARKET_NOT_FRESH",
  11: "MARKET_NOT_LISTED",
  12: "TOKEN_INSUFFICIENT_ALLOWANCE",
  13: "TOKEN_INSUFFICIENT_BALANCE",
  14: "TOKEN_INSUFFICIENT_CASH",
  15: "TOKEN_TRANSFER_IN_FAILED",
  16: "TOKEN_TRANSFER_OUT_FAILED",
};

/** FailureInfo values that appear on the three real failed borrows and the repay paths this product uses. */
export const COMPOUND_INFO: Readonly<Record<number, string>> = {
  7: "BORROW_ACCUMULATED_BALANCE_CALCULATION_FAILED",
  8: "BORROW_ACCRUE_INTEREST_FAILED",
  9: "BORROW_CASH_NOT_AVAILABLE",
  10: "BORROW_FRESHNESS_CHECK",
  11: "BORROW_NEW_TOTAL_BALANCE_CALCULATION_FAILED",
  12: "BORROW_NEW_ACCOUNT_BORROW_BALANCE_CALCULATION_FAILED",
  13: "BORROW_MARKET_NOT_LISTED",
  14: "BORROW_COMPTROLLER_REJECTION",
};

/** The comptroller's own detail codes (ComptrollerErrorReporter.Error). */
export const COMPTROLLER_DETAIL: Readonly<Record<number, string>> = {
  0: "NO_ERROR",
  1: "UNAUTHORIZED",
  2: "COMPTROLLER_MISMATCH",
  3: "INSUFFICIENT_SHORTFALL",
  4: "INSUFFICIENT_LIQUIDITY",
  5: "INVALID_CLOSE_FACTOR",
  6: "INVALID_COLLATERAL_FACTOR",
  7: "INVALID_LIQUIDATION_INCENTIVE",
  8: "MARKET_NOT_ENTERED",
  9: "MARKET_NOT_LISTED",
  10: "MARKET_ALREADY_LISTED",
  11: "MATH_ERROR",
  12: "NONZERO_BORROW_BALANCE",
  13: "PRICE_ERROR",
  14: "REJECTION",
  15: "SNAPSHOT_ERROR",
  16: "TOO_MANY_ASSETS",
  17: "TOO_MUCH_REPAY",
};

export interface FailureReading {
  error: number;
  info: number;
  detail: number;
  errorName: string;
  infoName: string;
  detailName: string;
  plain: string;
}

function name(table: Readonly<Record<number, string>>, n: number): string {
  return table[n] ?? `code ${n} (not in the decoder table)`;
}

export function readFailure(error: number, info: number, detail: number): FailureReading {
  const errorName = name(COMPOUND_ERROR, error);
  const infoName = name(COMPOUND_INFO, info);
  const detailName = error === 3 || error === 4 ? name(COMPTROLLER_DETAIL, detail) : `detail ${detail}`;
  const plain =
    error === 3 && detail === 4
      ? "QIELend refused the borrow: the account had no spare borrowing power. No dollars were lent, but the transaction still mined."
      : error === 0
        ? "QIELend reports no failure."
        : `QIELend reported a failure (${errorName}). The transaction mined, but the action did not happen.`;
  return { error, info, detail, errorName, infoName, detailName, plain };
}

/** What the plain return code of a repay means, for the rescue preview. 0 is the only success. */
export function repayCodeMeaning(code: number): string {
  if (code === 0) return "Repayment accepted.";
  if (code === 12) return "The payer had not approved enough dollars.";
  if (code === 13) return "The payer did not hold enough dollars.";
  if (code === 9) return "There was no debt to repay.";
  return `QIELend refused (${name(COMPOUND_ERROR, code)}).`;
}
