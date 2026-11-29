// File: web/lib/dust-ledger.ts
// The drip ledger lives on chain, not on the web host: it is rebuilt from the dust wallet's own outgoing transfers
// (Blockscout account module) plus the sends made by this server instance that the explorer has not indexed yet.
// A cold start therefore cannot reset the per-address cap, and no database is needed (the app stays stateless).
// It fails CLOSED: any explorer answer that is not a clear transfer list (or a clear "no transactions") throws,
// so the caps are never computed from an empty list that only looks empty.
import { QIE_EXPLORER_URL } from "@adapters/qie/chain";
import { applyDrip, EMPTY_DRIP_STATE, normalizeAddress, type DripState } from "../../scripts/dust/drip-core";

interface TxItem { from: string; to: string; value: string; isError?: string; hash: string }
interface ExplorerBody { status?: string; message?: string; result?: unknown }
export interface RememberedSend { to: string; wei: bigint }

/** The page size asked of the explorer. A full page means there may be more history, so it is refused. */
export const LEDGER_PAGE_SIZE = 500;

/** tx hash (lowercase) -> send made by this instance. Written BEFORE the broadcast, so a timeout still counts. */
const recent = new Map<string, RememberedSend>();

export function rememberSend(to: string, amountWei: bigint, txHash: string): void {
  const key = normalizeAddress(to);
  if (key) recent.set(txHash.toLowerCase(), { to: key, wei: amountWei });
}

/** Pure: builds the state from a transfer list. Failed transfers and items with no valid recipient do not count. */
export function stateFromTransfers(dustAddress: string, items: readonly TxItem[], extra: Iterable<RememberedSend> = []): DripState {
  const dust = dustAddress.toLowerCase();
  let state = EMPTY_DRIP_STATE;
  for (const t of items) {
    if (t.from?.toLowerCase() !== dust || t.isError === "1" || t.value === "0") continue;
    if (typeof t.to !== "string" || normalizeAddress(t.to) === null) continue;
    state = applyDrip(state, t.to, BigInt(t.value));
  }
  for (const send of extra) state = applyDrip(state, send.to, send.wei);
  return state;
}

/** Accepts only a transfer array or Blockscout's explicit empty answer; everything else is an outage. */
export function transfersFromBody(body: ExplorerBody): TxItem[] {
  if (Array.isArray(body.result)) {
    if (body.result.length >= LEDGER_PAGE_SIZE) throw new Error("explorer page is full, the drip history may be longer");
    return body.result as TxItem[];
  }
  if (body.status === "0" && body.message === "No transactions found") return [];
  throw new Error(`explorer gave no transfer list (${String(body.message ?? "no message")})`);
}

/** Sends seen in this instance are already in `items` once indexed; only the unindexed ones are added, by tx hash. */
function unindexedSends(items: readonly TxItem[]): RememberedSend[] {
  const indexed = new Set(items.map((i) => String(i.hash).toLowerCase()));
  for (const hash of indexed) recent.delete(hash);
  return [...recent.values()];
}

export async function loadDripState(dustAddress: string, baseUrl = QIE_EXPLORER_URL): Promise<DripState> {
  const url = `${baseUrl}/api?module=account&action=txlist&address=${dustAddress}&sort=asc&page=1&offset=${LEDGER_PAGE_SIZE}`;
  const res = await fetch(url, { signal: AbortSignal.timeout(15_000) });
  if (!res.ok) throw new Error(`explorer answered HTTP ${res.status}`);
  const items = transfersFromBody((await res.json()) as ExplorerBody);
  return stateFromTransfers(dustAddress, items, unindexedSends(items));
}
