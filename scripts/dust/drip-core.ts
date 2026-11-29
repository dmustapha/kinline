// File: scripts/dust/drip-core.ts
// Deterministic core of the judge gas-dust drip. Pure functions, no I/O, no clock, no key. The only import is viem's
// pure EIP-55 checksum check, so a mistyped checksummed address is refused instead of funded.
// Rule: a disclosed TEAM key may send a tiny amount of QIE (default 0.03) to a visitor address so the visitor can
// pay gas for one rescue press. Capped per address and in total. The HTTP route and the signer live in part B.
import { isAddress } from "viem";

export const DRIP_PER_ADDRESS_WEI = 30_000_000_000_000_000n; // 0.03 QIE
export const DRIP_TOTAL_CAP_WEI = 300_000_000_000_000_000n; // 0.30 QIE, ten addresses at the default

export interface DripConfig {
  enabled: boolean;
  perAddressWei: bigint;
  totalCapWei: bigint;
}

export interface DripState {
  /** lowercase address -> wei already dripped to it */
  dripped: Readonly<Record<string, bigint>>;
  totalWei: bigint;
}

export type DripRefusal =
  | "DISABLED"
  | "INVALID_ADDRESS"
  | "TEAM_ADDRESS"
  | "IS_CONTRACT"
  | "ALREADY_HAS_GAS"
  | "ALREADY_DRIPPED"
  | "TOTAL_CAP_REACHED";

export type DripDecision = { ok: true; amountWei: bigint } | { ok: false; reason: DripRefusal };

export interface DripRequest {
  address: string;
  recipientBalanceWei: bigint;
  recipientIsContract: boolean;
  teamAddresses: readonly string[];
  state: DripState;
  config: DripConfig;
}

export const DEFAULT_DRIP_CONFIG: DripConfig = {
  enabled: true,
  perAddressWei: DRIP_PER_ADDRESS_WEI,
  totalCapWei: DRIP_TOTAL_CAP_WEI,
};

export const EMPTY_DRIP_STATE: DripState = { dripped: {}, totalWei: 0n };

const ADDRESS_RE = /^0x[0-9a-fA-F]{40}$/;
const ZERO_ADDRESS = "0x0000000000000000000000000000000000000000";

/** Mixed-case input claims an EIP-55 checksum, so it must carry a correct one. All-lower and all-upper hex stay accepted. */
function checksumHolds(address: string): boolean {
  const hex = address.slice(2);
  if (hex === hex.toLowerCase() || hex === hex.toUpperCase()) return true;
  return isAddress(address, { strict: true });
}

export function normalizeAddress(address: string): string | null {
  if (!ADDRESS_RE.test(address) || !checksumHolds(address)) return null;
  const lower = address.toLowerCase();
  return lower === ZERO_ADDRESS ? null : lower;
}

export function decideDrip(req: DripRequest): DripDecision {
  const { config, state } = req;
  if (!config.enabled) return { ok: false, reason: "DISABLED" };
  const addr = normalizeAddress(req.address);
  if (addr === null) return { ok: false, reason: "INVALID_ADDRESS" };
  if (req.teamAddresses.some((t) => t.toLowerCase() === addr)) return { ok: false, reason: "TEAM_ADDRESS" };
  if (req.recipientIsContract) return { ok: false, reason: "IS_CONTRACT" };
  if (req.recipientBalanceWei >= config.perAddressWei) return { ok: false, reason: "ALREADY_HAS_GAS" };
  const already = state.dripped[addr] ?? 0n;
  if (already >= config.perAddressWei) return { ok: false, reason: "ALREADY_DRIPPED" };
  const amountWei = config.perAddressWei - already;
  if (state.totalWei + amountWei > config.totalCapWei) return { ok: false, reason: "TOTAL_CAP_REACHED" };
  return { ok: true, amountWei };
}

/** Returns the new state after a drip was actually sent. The input state is never mutated. */
export function applyDrip(state: DripState, address: string, amountWei: bigint): DripState {
  const addr = normalizeAddress(address);
  if (addr === null) throw new Error("applyDrip: invalid address");
  const already = state.dripped[addr] ?? 0n;
  return { dripped: { ...state.dripped, [addr]: already + amountWei }, totalWei: state.totalWei + amountWei };
}

export function remainingBudgetWei(state: DripState, config: DripConfig): bigint {
  const left = config.totalCapWei - state.totalWei;
  return left > 0n ? left : 0n;
}
