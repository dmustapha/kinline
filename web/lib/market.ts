// File: web/lib/market.ts
// QIELend market reads for the engine: collateral factor, available cash, a borrower's debt and supplied collateral.
import { formatUnits, type Address } from "viem";
import { comptrollerAbi, qTokenAbi } from "@shared/kinvault-abi";
import { qTokenUserAbi } from "./abis";
import { publicClient, OFFICIAL } from "./chain";
import { COMPOUND_ERROR } from "@/features/status-truth/codes";

export interface MarketState {
  collateralFactor: number;
  cashUsd: number;
}

export async function readMarket(): Promise<MarketState> {
  const [market, cash] = await Promise.all([
    publicClient.readContract({ address: OFFICIAL.COMPTROLLER, abi: comptrollerAbi, functionName: "markets", args: [OFFICIAL.qWQIE] }),
    publicClient.readContract({ address: OFFICIAL.qQUSDC, abi: qTokenAbi, functionName: "getCash" }),
  ]);
  return { collateralFactor: Number(formatUnits(market[1], 18)), cashUsd: Number(formatUnits(cash, 6)) };
}

export async function readPosition(account: Address): Promise<{ debt: bigint; supplied: bigint }> {
  const debt = await publicClient.readContract({ address: OFFICIAL.qQUSDC, abi: qTokenAbi, functionName: "borrowBalanceStored", args: [account] });
  const supplied = await publicClient.readContract({ address: OFFICIAL.qWQIE, abi: qTokenUserAbi, functionName: "balanceOf", args: [account] });
  return { debt, supplied };
}

/** QIELend steps whose function returns a uint error code (Compound V2: 0 means success) instead of reverting. */
const CODE_STEPS = new Set(["supply", "borrow", "repay"]);

/**
 * Reads the uint return of an eth_call (F-14). QIELend answers a refused mint, borrow or repay with a nonzero code, and
 * the dry run shows that code BEFORE signing. Returns the code, or null when the step returns no code.
 */
export function returnCode(stepId: string, data: `0x${string}` | undefined): bigint | null {
  if (!CODE_STEPS.has(stepId) || !data || data.length < 66) return null;
  return BigInt(data.slice(0, 66));
}

/** eth_call of one borrow or repay step. A revert is thrown to the caller; a nonzero QIELend code is returned. */
export async function dryRunStep(step: { id: string; to: Address; data: `0x${string}`; value: bigint }, from: Address): Promise<bigint | null> {
  const { data } = await publicClient.call({ account: from, to: step.to, data: step.data, value: step.value });
  const code = returnCode(step.id, data);
  return code !== null && code !== 0n ? code : null;
}

/** The plain sentence for a step QIELend would refuse, shown before any signature. */
export function codeSentence(label: string, code: bigint): string {
  const name = COMPOUND_ERROR[Number(code)] ?? "an unknown reason";
  return `QIELend would refuse the step "${label}" right now (code ${code.toString()}, ${name}). Nothing was sent.`;
}
