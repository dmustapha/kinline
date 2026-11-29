// File: web/lib/dust-handler.ts
// The HTTP-free core of POST /api/dust. All I/O arrives through `DripDeps`, so tests run against a local fakes with no key
// and no chain. The caps and refusals come from scripts/dust/drip-core.ts (decideDrip); this file only wires them.
import { applyDrip, decideDrip, remainingBudgetWei, type DripConfig, type DripRefusal, type DripState } from "../../scripts/dust/drip-core";

export interface DripDeps {
  getBalance(address: string): Promise<bigint>;
  isContract(address: string): Promise<boolean>;
  loadState(): Promise<DripState>;
  dustBalance(): Promise<bigint>;
  send(to: string, amountWei: bigint): Promise<string>;
  team: readonly string[];
  config: DripConfig;
}

export type DripResponse =
  | { status: 200; body: { ok: true; txHash: string; amountWei: string; label: string } }
  | { status: 400 | 403 | 409 | 429 | 502 | 503; body: { ok: false; reason: DripRefusal | "BAD_REQUEST" | "RATE_LIMITED" | "DUST_EMPTY" | "SEND_FAILED"; message: string } };

const COPY: Record<string, string> = {
  DISABLED: "The gas drip is switched off right now. Ask the team for a few cents of QIE.",
  INVALID_ADDRESS: "That does not look like a wallet address.",
  TEAM_ADDRESS: "That address belongs to the team, so it does not get a drip.",
  IS_CONTRACT: "That address is a contract, so it cannot press buttons.",
  ALREADY_HAS_GAS: "You already hold enough QIE for the press. No drip needed.",
  ALREADY_DRIPPED: "This address already received its one drip.",
  TOTAL_CAP_REACHED: "The team's gas fund for this event is used up. Ask the team for a few cents of QIE.",
  BAD_REQUEST: "Send a JSON body like {\"address\":\"0x followed by 40 hex characters\"}.",
  RATE_LIMITED: "Too many requests. Wait a minute and try again.",
  DUST_EMPTY: "The gas fund is empty. Ask the team for a few cents of QIE.",
  SEND_FAILED: "The drip could not be sent. Nothing was spent. Try again in a minute.",
};

export const DRIP_LABEL = "Sent from the disclosed TEAM gas wallet. 0.03 QIE, once per address.";

const status403 = new Set<string>(["TEAM_ADDRESS", "IS_CONTRACT", "DISABLED"]);

function refusal(reason: DripRefusal): DripResponse {
  const status = status403.has(reason) ? 403 : reason === "INVALID_ADDRESS" ? 400 : reason === "TOTAL_CAP_REACHED" ? 503 : 409;
  return { status, body: { ok: false, reason, message: COPY[reason] ?? "Refused." } };
}

let queue: Promise<unknown> = Promise.resolve();

/** One drip at a time per server instance, so two requests cannot both read the same ledger and both send. */
function serial<T>(job: () => Promise<T>): Promise<T> {
  const run = queue.then(job, job);
  queue = run.catch(() => undefined);
  return run;
}

export async function handleDrip(deps: DripDeps, address: unknown): Promise<DripResponse> {
  if (typeof address !== "string") return { status: 400, body: { ok: false, reason: "BAD_REQUEST", message: COPY.BAD_REQUEST ?? "" } };
  return serial(async () => {
    const [balance, contract, state] = await Promise.all([
      deps.getBalance(address).catch(() => 0n),
      deps.isContract(address).catch(() => false),
      deps.loadState(),
    ]);
    const decision = decideDrip({ address, recipientBalanceWei: balance, recipientIsContract: contract, teamAddresses: deps.team, state, config: deps.config });
    if (!decision.ok) return refusal(decision.reason);
    if ((await deps.dustBalance()) < decision.amountWei) return { status: 503 as const, body: { ok: false as const, reason: "DUST_EMPTY" as const, message: COPY.DUST_EMPTY ?? "" } };
    try {
      const txHash = await deps.send(address, decision.amountWei);
      return { status: 200 as const, body: { ok: true as const, txHash, amountWei: decision.amountWei.toString(), label: DRIP_LABEL } };
    } catch {
      return { status: 502 as const, body: { ok: false as const, reason: "SEND_FAILED" as const, message: COPY.SEND_FAILED ?? "" } };
    }
  });
}

export function budgetLeft(state: DripState, config: DripConfig): bigint {
  return remainingBudgetWei(state, config);
}

export function recordSent(state: DripState, address: string, amountWei: bigint): DripState {
  return applyDrip(state, address, amountWei);
}
