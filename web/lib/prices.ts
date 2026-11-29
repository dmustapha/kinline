// File: web/lib/prices.ts
// The page-side price read (L2 advice only). It mirrors the contract's worse-of rule: the lower of the feed and the pool.
// The contract's own `guardedPrice` stays the authority for rescue; this exists so the borrow page works before any vault.
import { feedAbi, pairAbi } from "@shared/kinvault-abi";
import { publicClient, OFFICIAL } from "./chain";

export interface PriceSnapshot {
  feedUsd: number;
  poolUsd: number;
  worseUsd: number;
  feedAgeSeconds: number;
  gapBps: number;
}

export function worseOf(feedUsd: number, poolUsd: number): number {
  return Math.min(feedUsd, poolUsd);
}

export function gapBps(feedUsd: number, poolUsd: number): number {
  const hi = Math.max(feedUsd, poolUsd);
  return hi === 0 ? 0 : Math.round((Math.abs(feedUsd - poolUsd) / hi) * 10_000);
}

export async function readPrices(): Promise<PriceSnapshot> {
  const [round, reserves, block] = await Promise.all([
    publicClient.readContract({ address: OFFICIAL.FEED_QIE_USD, abi: feedAbi, functionName: "latestRoundData" }),
    publicClient.readContract({ address: OFFICIAL.PAIR_WQIE_QUSDC, abi: pairAbi, functionName: "getReserves" }),
    publicClient.getBlock(),
  ]);
  const feedUsd = Number(round[1]) / 1e8;
  const wqie = Number(reserves[0]) / 1e18;
  const qusdc = Number(reserves[1]) / 1e6;
  const poolUsd = wqie === 0 ? 0 : qusdc / wqie;
  const feedAgeSeconds = Math.max(0, Number(block.timestamp) - Number(round[3]));
  return { feedUsd, poolUsd, worseUsd: worseOf(feedUsd, poolUsd), feedAgeSeconds, gapBps: gapBps(feedUsd, poolUsd) };
}
