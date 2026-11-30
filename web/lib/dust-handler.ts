// File: web/lib/dust-handler.ts
// The HTTP-free core of POST /api/dust. All I/O arrives through `DripDeps`, so tests run against a local fakes with no key
// and no chain. The caps and refusals come from scripts/dust/drip-core.ts (decideDrip); this file only wires them.
// Every external read that a cap or a recipient check depends on fails CLOSED: a failed read refuses, it never drips.
import { parseEther } from "viem";
import {
  applyDrip,
  decideDrip,
  DEFAULT_DRIP_CONFIG,
  DRIP_TOTAL_CAP_WEI,
  normalizeAddress,
  remainingBudgetWei,
  type DripConfig,
  type DripRefusal,
  type DripState,
} from "../../scripts/dust/drip-core";

export interface DripDeps {
  getBalance(address: string): Promise<bigint>;
  isContract(address: string): Promise<boolean>;
  loadState(): Promise<DripState>;
  dustBalance(): Promise<bigint>;
  /** Signs and broadcasts. Throw `DripSendError(false)` only when nothing can have reached the chain. `nonce`, when given,
   * is the exact nonce the caps were checked against and MUST be the one signed (stress ST-DUST-1b). */
  send(to: string, amountWei: bigint, nonce?: number): Promise<string>;
  /** The dust wallet's nonce at "latest" and "pending". pending > latest means a drip is still in flight. */
  nonces?(): Promise<{ latest: number; pending: number }>;
  team: readonly string[];
  config: DripConfig;
}

/** Thrown by `send`. `broadcast` false means the transaction never left this server, so nothing was spent. */
export class DripSendError extends Error {
  constructor(readonly broadcast: boolean, message: string, readonly txHash?: string) {
    super(message);
    this.name = "DripSendError";
  }
}

type Reason = DripRefusal | "BAD_REQUEST" | "RATE_LIMITED" | "DUST_EMPTY" | "SEND_FAILED" | "SEND_UNCERTAIN" | "LEDGER_UNAVAILABLE" | "RPC_UNAVAILABLE" | "BUSY_TRY_AGAIN";

export type DripResponse =
  | { status: 200; body: { ok: true; txHash: string; amountWei: string; label: string } }
  | { status: 400 | 403 | 409 | 429 | 502 | 503; body: { ok: false; reason: Reason; message: string; txHash?: string } };

const COPY: Record<Reason, string> = {
  DISABLED: "The gas drip is switched off right now. Ask the team for a few cents of QIE.",
  INVALID_ADDRESS: "That does not look like a wallet address. If it has mixed capitals, check the checksum.",
  TEAM_ADDRESS: "That address belongs to the team, so it does not get a drip.",
  IS_CONTRACT: "That address is a contract, so it cannot press buttons.",
  ALREADY_HAS_GAS: "You already hold enough QIE for the press. No drip needed.",
  ALREADY_DRIPPED: "This address already received its one drip.",
  TOTAL_CAP_REACHED: "The team's gas fund for this event is used up. Ask the team for a few cents of QIE.",
  BAD_REQUEST: "Send a JSON body like {\"address\":\"0x followed by 40 hex characters\"}.",
  RATE_LIMITED: "Too many requests. Wait a minute and try again.",
  DUST_EMPTY: "The gas fund is empty. Ask the team for a few cents of QIE.",
  SEND_FAILED: "The drip could not be sent. Nothing was spent. Try again in a minute.",
  SEND_UNCERTAIN: "The drip may or may not have gone out. Check your wallet or the explorer link before asking again.",
  LEDGER_UNAVAILABLE: "The gas fund cannot check its ledger right now, because the QIE explorer is not answering. Nothing was sent. Try again in a minute.",
  RPC_UNAVAILABLE: "The gas fund cannot read the QIE chain right now. Nothing was sent. Try again in a minute.",
  BUSY_TRY_AGAIN: "Another drip is still on its way. Nothing was sent. Try again in a few seconds.",
};

export const DRIP_LABEL = "Sent from the disclosed TEAM gas wallet. 0.03 QIE, once per address. It is on its way: give it a few seconds before you press.";

/** The drip refuses to sign when the network asks more than this per gas (live QIE is about 1.1 gwei). */
export const MAX_DRIP_GAS_PRICE_WEI = 5_000_000_000n;

const status403 = new Set<string>(["TEAM_ADDRESS", "IS_CONTRACT", "DISABLED"]);
const status503 = new Set<string>(["TOTAL_CAP_REACHED", "DUST_EMPTY", "LEDGER_UNAVAILABLE", "RPC_UNAVAILABLE"]);

function fail(reason: Reason, txHash?: string): DripResponse {
  const status = status403.has(reason) ? 403
    : reason === "INVALID_ADDRESS" || reason === "BAD_REQUEST" ? 400
    : status503.has(reason) ? 503
    : reason === "SEND_FAILED" || reason === "SEND_UNCERTAIN" ? 502
    : reason === "RATE_LIMITED" ? 429 : 409;
  return { status, body: { ok: false, reason, message: COPY[reason], ...(txHash ? { txHash } : {}) } };
}

/** Reads the env cap, never above the advertised 0.30 QIE: a typo such as `30` keeps the default instead of lifting it. */
export function dripConfigFromEnv(env: Record<string, string | undefined>): DripConfig {
  const total = env.DRIP_TOTAL_CAP_QIE;
  const parsed = total && /^\d+(\.\d+)?$/.test(total) ? parseEther(total) : null;
  const totalCapWei = parsed !== null && parsed <= DRIP_TOTAL_CAP_WEI ? parsed : DRIP_TOTAL_CAP_WEI;
  if (parsed !== null && parsed > DRIP_TOTAL_CAP_WEI) console.error(`DRIP_TOTAL_CAP_QIE=${total} is above the 0.30 QIE ceiling, using 0.30`);
  return { ...DEFAULT_DRIP_CONFIG, enabled: env.DRIP_ENABLED !== "false", totalCapWei };
}

/** Throws (before anything is signed) when the prepared fee is above the ceiling. */
export function assertFeeCeiling(fees: { gasPrice?: bigint; maxFeePerGas?: bigint }): void {
  const asked = fees.maxFeePerGas ?? fees.gasPrice;
  if (asked === undefined || asked > MAX_DRIP_GAS_PRICE_WEI) throw new DripSendError(false, `drip fee ${String(asked)} wei per gas is above the ceiling`);
}

let queue: Promise<unknown> = Promise.resolve();

/** One drip at a time per server instance, so two requests cannot both read the same ledger and both send. */
function serial<T>(job: () => Promise<T>): Promise<T> {
  const run = queue.then(job, job);
  queue = run.catch(() => undefined);
  return run;
}

interface DripInputs { balance: bigint; contract: boolean; state: DripState; sent: number }

/** The chain reads and the ledger read, each failing closed with its own reason. */
async function readInputs(deps: DripDeps, address: string): Promise<DripInputs | DripResponse> {
  const [balance, contract, state, nonces] = await Promise.allSettled([
    deps.getBalance(address),
    deps.isContract(address),
    deps.loadState(),
    deps.nonces ? deps.nonces() : Promise.resolve({ latest: 0, pending: 0 }),
  ]);
  if (state.status === "rejected") return fail("LEDGER_UNAVAILABLE");
  if (balance.status === "rejected" || contract.status === "rejected" || nonces.status === "rejected") return fail("RPC_UNAVAILABLE");
  if (nonces.value.pending > nonces.value.latest) return fail("BUSY_TRY_AGAIN");
  return { balance: balance.value, contract: contract.value, state: state.value, sent: nonces.value.pending };
}

/**
 * Chain-authoritative total cap (stress ST-DUST-1). The explorer ledger can lag behind the chain, and each server
 * instance only remembers its own sends, so two instances inside the indexing lag could each see room under the
 * total cap. Every transaction the dust wallet ever sent is counted by its nonce and each one is at most
 * perAddressWei, so refusing once (nonce + 1) drips would pass the cap keeps the total under it whatever the ledger
 * says; two instances that read the same nonce sign the same nonce, and only one of those can be mined.
 */
export function nonceCapReached(sentSoFar: number, config: DripConfig): boolean {
  return BigInt(sentSoFar + 1) * config.perAddressWei > config.totalCapWei;
}

async function sendDrip(deps: DripDeps, address: string, amountWei: bigint, nonce: number | undefined): Promise<DripResponse> {
  try {
    const txHash = await deps.send(address, amountWei, nonce);
    return { status: 200, body: { ok: true, txHash, amountWei: amountWei.toString(), label: DRIP_LABEL } };
  } catch (err) {
    // Only a send that provably never left this server may say "Nothing was spent".
    if (err instanceof DripSendError && !err.broadcast) return fail("SEND_FAILED");
    return fail("SEND_UNCERTAIN", err instanceof DripSendError ? err.txHash : undefined);
  }
}

export async function handleDrip(deps: DripDeps, address: unknown): Promise<DripResponse> {
  if (typeof address !== "string") return fail("BAD_REQUEST");
  if (!deps.config.enabled) return fail("DISABLED");
  if (normalizeAddress(address) === null) return fail("INVALID_ADDRESS");
  return serial(async () => {
    const inputs = await readInputs(deps, address);
    if ("status" in inputs) return inputs;
    if (nonceCapReached(inputs.sent, deps.config)) return fail("TOTAL_CAP_REACHED");
    const decision = decideDrip({ address, recipientBalanceWei: inputs.balance, recipientIsContract: inputs.contract, teamAddresses: deps.team, state: inputs.state, config: deps.config });
    if (!decision.ok) return fail(decision.reason);
    const dust = await deps.dustBalance().catch(() => null);
    if (dust === null) return fail("RPC_UNAVAILABLE");
    if (dust < decision.amountWei) return fail("DUST_EMPTY");
    // Sign with the nonce the cap was checked against: an instance whose read went stale signs a nonce that is already
    // used and the chain refuses it, so no drip can ever be mined with a nonce the cap did not allow.
    return sendDrip(deps, address, decision.amountWei, deps.nonces ? inputs.sent : undefined);
  });
}

export function budgetLeft(state: DripState, config: DripConfig): bigint {
  return remainingBudgetWei(state, config);
}

export function recordSent(state: DripState, address: string, amountWei: bigint): DripState {
  return applyDrip(state, address, amountWei);
}
