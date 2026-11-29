// File: scripts/keeper/rpc.ts
// RPC endpoint list for the keeper (wire W-2, closes debug N-12 / DH-3). The keeper used a single RPC URL, so one
// unreachable node stopped every pass. Rules:
//   QIE_RPC_URLS (comma list)   -> exactly that list, in order (explicit operator choice, nothing added)
//   QIE_RPC_URL on an official  -> that URL first, then the other two official nodes
//   QIE_RPC_URL elsewhere       -> only that URL (a local stub or a fork must never fail over to mainnet)
//   neither set                 -> the three official nodes
export const OFFICIAL_RPCS = [
  "https://rpc5mainnet.qie.digital",
  "https://rpc1mainnet.qie.digital",
  "https://rpc2mainnet.qie.digital",
] as const;

const clean = (u: string): string => u.trim().replace(/\/+$/, "");
const isOfficial = (u: string): boolean => OFFICIAL_RPCS.some((o) => o === u);

export function keeperRpcUrls(env: Record<string, string | undefined>): string[] {
  const list = (env.QIE_RPC_URLS ?? "").split(",").map(clean).filter((u) => u.length > 0);
  if (list.length > 0) return [...new Set(list)];
  const single = clean(env.QIE_RPC_URL ?? "");
  if (single === "") return [...OFFICIAL_RPCS];
  return isOfficial(single) ? [...new Set([single, ...OFFICIAL_RPCS])] : [single];
}
