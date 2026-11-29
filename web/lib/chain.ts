// File: web/lib/chain.ts
// Read-only viem client for chain 1990 plus the official address map re-exported from the single QIE adapter.
// Reads fail over across three public RPCs (R19): the configured one first, then the other two, never a blank success.
import { createPublicClient, fallback, http } from "viem";
import { OFFICIAL, qieMainnet, explorerAddress, explorerTx } from "@adapters/qie/chain";
import { RPC_URL } from "./config";

export const RPC_FALLBACKS = [
  "https://rpc5mainnet.qie.digital",
  "https://rpc1mainnet.qie.digital",
  "https://rpc2mainnet.qie.digital",
] as const;

/** The configured URL first, then every public fallback that is not the same URL. */
export function rpcUrlList(primary: string): string[] {
  const clean = primary.trim().replace(/\/+$/, "");
  return [...new Set([clean, ...RPC_FALLBACKS].filter((u) => u.length > 0))];
}

export const publicClient = createPublicClient({
  chain: qieMainnet,
  transport: fallback(rpcUrlList(RPC_URL).map((url) => http(url, { timeout: 15_000, retryCount: 1 }))),
});

export { OFFICIAL, qieMainnet, explorerAddress, explorerTx };
