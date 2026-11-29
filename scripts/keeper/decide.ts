// File: scripts/keeper/decide.ts
// Deterministic core of the keeper. Pure functions, no imports, no I/O: what to press and when to retry.
// The keeper may only ever press these three functions of KinVault.

export const ALLOWED_ACTIONS = ["activate", "rescue", "release"] as const;
export type Action = (typeof ALLOWED_ACTIONS)[number];

export interface Snapshot {
  amount: bigint; // pledges(borrower).amount
  active: boolean; // pledges(borrower).active
  expiry: bigint; // pledges(borrower).expiry, unix seconds
  debt: bigint; // previewRescue(borrower).debt (QIELend borrowBalanceStored)
  allowed: boolean; // previewRescue(borrower).allowed
  nowSec: bigint; // chain time of the read
}

export interface Decision {
  action: Action | "none";
  reason: string;
}

export function decide(s: Snapshot): Decision {
  if (s.amount === 0n) return { action: "none", reason: "NO_PLEDGE" };
  if (!s.active) return decidePending(s);
  if (s.debt === 0n) return { action: "release", reason: "LOAN_REPAID" };
  if (s.allowed) return { action: "rescue", reason: "BELOW_TRIGGER" };
  return { action: "none", reason: "HEALTHY_OR_COOLDOWN" };
}

function decidePending(s: Snapshot): Decision {
  if (s.expiry <= s.nowSec) return { action: "none", reason: "PENDING_EXPIRED" };
  if (s.debt > 0n) return { action: "activate", reason: "DEBT_CONFIRMED" };
  return { action: "none", reason: "WAITING_FOR_BORROW" };
}

export function isAllowedAction(value: string): value is Action {
  return (ALLOWED_ACTIONS as readonly string[]).includes(value);
}

/** Exponential backoff: base * 2^(failures - 1), capped. failures is the count of consecutive failures (>= 1). */
export function backoffSeconds(failures: number, baseSec = 60, maxSec = 3600): number {
  if (failures <= 0) return 0;
  const exp = Math.min(failures - 1, 20);
  return Math.min(baseSec * 2 ** exp, maxSec);
}

export function isDue(nowSec: number, nextAttemptSec: number | undefined): boolean {
  return nextAttemptSec === undefined || nowSec >= nextAttemptSec;
}

/** The keeper sends only when KEEPER_ARMED is exactly "1" and --dry-run is absent. Anything else is read-only. */
export function resolveMode(argv: readonly string[], env: Readonly<Record<string, string | undefined>>): { armed: boolean; dryRun: boolean } {
  const armed = env.KEEPER_ARMED === "1" && !argv.includes("--dry-run");
  return { armed, dryRun: !armed };
}

/** KEEPER_WATCH_ONLY: comma separated borrower addresses that replace the log-scanned watch list. Empty or unset means scan. */
export function parseWatchOnly(raw: string | undefined): string[] | null {
  const list = (raw ?? "").split(",").map((a) => a.trim().toLowerCase()).filter((a) => a !== "");
  if (list.length === 0) return null;
  if (!list.every((a) => /^0x[0-9a-f]{40}$/.test(a))) throw new Error("KEEPER_WATCH_ONLY holds a malformed address");
  return [...new Set(list)];
}

export interface KeeperState {
  vault: string;
  lastBlock: string;
  borrowers: string[];
  lastOkRefreshAt: number;
}

/** A saved state is trusted only when it has the exact shape and belongs to this vault. Anything else means rescan. */
export function parseState(raw: unknown, vault: string): KeeperState | null {
  if (typeof raw !== "object" || raw === null) return null;
  const s = raw as Record<string, unknown>;
  if (typeof s.vault !== "string" || s.vault.toLowerCase() !== vault.toLowerCase()) return null;
  if (typeof s.lastBlock !== "string" || !/^\d+$/.test(s.lastBlock)) return null;
  if (!Array.isArray(s.borrowers) || !s.borrowers.every((b) => typeof b === "string" && /^0x[0-9a-f]{40}$/.test(b))) return null;
  const at = typeof s.lastOkRefreshAt === "number" && Number.isFinite(s.lastOkRefreshAt) ? s.lastOkRefreshAt : 0;
  return { vault: vault.toLowerCase(), lastBlock: s.lastBlock, borrowers: [...s.borrowers], lastOkRefreshAt: at };
}

/** The lock file holds "pid" (old format) or "pid:startTime". The start time guards against a reused PID. */
export function parseLock(text: string): { pid: number; start: string } {
  const [pidPart = "", ...rest] = text.trim().split(":");
  const pid = Number(pidPart);
  return { pid: Number.isInteger(pid) && pid > 0 ? pid : 0, start: rest.join(":") };
}

/** A borrower leaves the watch list only after this many consecutive NO_PLEDGE reads (one lagging read must not unwatch it). */
export const NO_PLEDGE_DROP_AFTER = 2;

/** True when a pending transaction should still block a new send: it has no receipt yet and is younger than maxAgeMs. */
export function pendingBlocksSend(hasReceipt: boolean, ageMs: number, maxAgeMs = 600_000): boolean {
  return !hasReceipt && ageMs < maxAgeMs;
}
