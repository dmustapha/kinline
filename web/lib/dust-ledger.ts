// File: web/lib/dust-ledger.ts
// The drip ledger lives on chain, not on the web host: it is rebuilt from the dust wallet's own outgoing transfers
// (Blockscout account module) plus the sends made by this server instance that the explorer has not indexed yet.
// A cold start therefore cannot reset the per-address cap, and no database is needed (the app stays stateless).
import { QIE_EXPLORER_URL } from "@adapters/qie/chain";
import { applyDrip, EMPTY_DRIP_STATE, normalizeAddress, type DripState } from "../../scripts/dust/drip-core";

interface TxItem { from: string; to: string; value: string; isError?: string; hash: string }

const recent = new Map<string, bigint>();

export function rememberSend(to: string, amountWei: bigint): void {
  const key = normalizeAddress(to);
  if (key) recent.set(`${key}:${recent.size}`, amountWei);
}

/** Pure: builds the state from a transfer list. Failed transfers do not count. */
export function stateFromTransfers(dustAddress: string, items: readonly TxItem[], extra: ReadonlyMap<string, bigint> = new Map()): DripState {
  const dust = dustAddress.toLowerCase();
  let state = EMPTY_DRIP_STATE;
  for (const t of items) {
    if (t.from?.toLowerCase() !== dust || t.isError === "1" || t.value === "0") continue;
    state = applyDrip(state, t.to, BigInt(t.value));
  }
  for (const [key, wei] of extra) state = applyDrip(state, key.split(":")[0] ?? "", wei);
  return state;
}

export async function loadDripState(dustAddress: string, baseUrl = QIE_EXPLORER_URL): Promise<DripState> {
  const url = `${baseUrl}/api?module=account&action=txlist&address=${dustAddress}&sort=asc&page=1&offset=500`;
  const res = await fetch(url, { signal: AbortSignal.timeout(15_000) });
  if (!res.ok) throw new Error(`explorer answered HTTP ${res.status}`);
  const body = (await res.json()) as { result?: TxItem[] | string };
  const items = Array.isArray(body.result) ? body.result : [];
  // Sends seen in this instance are already in `items` once indexed; counting both would double count, so only unindexed ones are added.
  const indexed = new Set(items.map((i) => i.to?.toLowerCase()));
  const pending = new Map([...recent].filter(([k]) => !indexed.has(k.split(":")[0] ?? "")));
  return stateFromTransfers(dustAddress, items, pending);
}
