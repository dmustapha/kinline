// File: web/lib/market.ts
// QIELend market reads for the engine: collateral factor, available cash, a borrower's debt and supplied collateral.
import { formatUnits, type Address } from "viem";
import { comptrollerAbi, qTokenAbi } from "@shared/kinvault-abi";
import { qTokenUserAbi } from "./abis";
import { publicClient, OFFICIAL } from "./chain";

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
