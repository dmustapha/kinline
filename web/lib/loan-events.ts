// File: web/lib/loan-events.ts
// The Tape's data: every KinVault event for ONE borrower, read from chain logs (read-only, Blockscout getLogs, the same
// reader the census uses), plus the Activated filter the census does not need. Pure decode and mapping are exported
// separately so they are unit-tested on fixtures; readLoanEvents is the thin I/O shell. No chain writes, no keys.
import { decodeEventLog, getAbiItem, toEventSelector, type Address } from "viem";
import { kinVaultAbi } from "@shared/kinvault-abi";
import { getLogs, type RawLog } from "@adapters/qie/blockscout";
import type { TapeEntry } from "@/components/harbour/types";
import { DEPLOY_BLOCK, KIN_VAULT } from "./config";
import { formatQie, formatUsdc } from "./format";
import { publicClient } from "./chain";
import { labelFor, teamLabel } from "./team";

/** Released carries a `why`; the Tape names the three endings apart. */
export type LoanEventKind = "pledged" | "activated" | "rescued" | "released" | "declined" | "refunded";

export interface LoanEvent {
  kind: LoanEventKind;
  block: number;
  logIndex: number;
  tx: string;
  borrower: string;
  backer?: string;
  caller?: string;
  /** Raw integer strings (QUSDC 6 decimals, QIE 18), never formatted here. */
  amount?: string;
  qieIn?: string;
  debt?: string;
  repaid?: string;
  tip?: string;
  debtAfter?: string;
}

export const LOAN_EVENT_NAMES = ["Pledged", "Activated", "Rescued", "Released"] as const;
type VaultEventName = (typeof LOAN_EVENT_NAMES)[number];

export const loanTopic = (name: VaultEventName): string => toEventSelector(getAbiItem({ abi: kinVaultAbi, name }));

const WHY: Record<string, LoanEventKind> = { repaid: "released", declined: "declined", expired: "refunded" };

function decode(log: RawLog) {
  return decodeEventLog({ abi: kinVaultAbi, data: log.data as `0x${string}`, topics: log.topics as [`0x${string}`, ...`0x${string}`[]] });
}

function toEvent(log: RawLog): LoanEvent | null {
  const at = { block: Number(BigInt(log.blockNumber)), logIndex: Number(BigInt(log.logIndex || "0x0")), tx: log.transactionHash };
  const e = decode(log);
  const borrower = e.args && "borrower" in e.args ? String(e.args.borrower).toLowerCase() : "";
  switch (e.eventName) {
    case "Pledged": return { ...at, kind: "pledged", borrower, backer: e.args.backer.toLowerCase(), amount: e.args.amount.toString(), qieIn: e.args.qieIn.toString() };
    case "Activated": return { ...at, kind: "activated", borrower, debt: e.args.debt.toString() };
    case "Rescued": return { ...at, kind: "rescued", borrower, caller: e.args.caller.toLowerCase(), repaid: e.args.repaid.toString(), tip: e.args.tip.toString(), debtAfter: e.args.debtAfter.toString() };
    case "Released": return { ...at, kind: WHY[e.args.why] ?? "released", borrower, backer: e.args.backer.toLowerCase(), amount: e.args.amount.toString() };
    default: return null;
  }
}

/** Pure: decode vault logs, keep only `borrower`'s, oldest first. Logs that fail to decode are skipped, never guessed. */
export function decodeLoanLogs(logs: readonly RawLog[], borrower: string): LoanEvent[] {
  const who = borrower.toLowerCase();
  const out: LoanEvent[] = [];
  for (const log of logs) {
    let ev: LoanEvent | null = null;
    try { ev = toEvent(log); } catch { ev = null; }
    if (ev && ev.borrower === who) out.push(ev);
  }
  return out.sort((a, b) => a.block - b.block || a.logIndex - b.logIndex);
}

const who = (address: string | undefined): string => (address ? labelFor(address) : "");
const usd = (raw: string | undefined): string => formatUsdc(BigInt(raw ?? "0"), 6);

function lines(e: LoanEvent): Pick<TapeEntry, "lines" | "stamp" | "highlight"> {
  switch (e.kind) {
    case "pledged": {
      const viaQie = BigInt(e.qieIn ?? "0") > 0n ? ` (from ${formatQie(BigInt(e.qieIn ?? "0"))} QIE)` : "";
      return { lines: [`Pledged ${usd(e.amount)}${viaQie}`, `by ${who(e.backer)}`], stamp: teamLabel(e.backer ?? "") ? { text: "TEAM backer", tone: "sodium" } : undefined };
    }
    case "activated": return { lines: ["Activated", `QIELend reported debt ${usd(e.debt)}`] };
    case "rescued": return { lines: [`Rescued ${usd(e.repaid)}`, `tip ${usd(e.tip)}`, `pressed by ${who(e.caller)}`], highlight: true, stamp: { text: "code 0", tone: "emerald" } };
    case "released": return { lines: [`Released ${usd(e.amount)}`, "to the backer"], stamp: { text: "home", tone: "emerald" } };
    case "declined": return { lines: [`Declined by the borrower`, `${usd(e.amount)} back to the backer`], stamp: { text: "declined", tone: "garnet" } };
    case "refunded": return { lines: [`Pledge expired`, `${usd(e.amount)} refunded to the backer`], stamp: { text: "expired", tone: "garnet" } };
  }
}

/** Tape kind for each event. TapeKind has no "declined": a decline is a refund the borrower chose, stamped as such. */
const TAPE_KIND: Record<LoanEventKind, TapeEntry["kind"]> = { pledged: "pledged", activated: "activated", rescued: "rescued", released: "released", declined: "refunded", refunded: "refunded" };

/** Pure: events to Tape entries (components/harbour/types.ts). Amounts are formatted, addresses carry TEAM labels. */
export function loanEventsToTape(events: readonly LoanEvent[]): TapeEntry[] {
  return events.map((e) => ({ block: e.block, kind: TAPE_KIND[e.kind], tx: e.tx, ...lines(e) }));
}

/** True once the last event closes the file (the pledge went home, was declined or refunded). */
export function tapeClosed(events: readonly LoanEvent[]): boolean {
  const last = events.at(-1);
  return last ? last.kind === "released" || last.kind === "declined" || last.kind === "refunded" : false;
}

const CACHE_MS = 60_000;
const cache = new Map<string, { at: number; value: Promise<LoanEvent[]> }>();

/**
 * Every Pledged / Activated / Rescued / Released (incl. declined, expired) event for one borrower, oldest first.
 * Server-side read (Blockscout); results are cached per address for a minute. Returns [] when the vault is not deployed.
 * Throws when the explorer fails, so the caller shows "could not read" and never an empty, falsely quiet tape.
 */
export function readLoanEvents(addr: string, options: { signal?: AbortSignal } = {}): Promise<LoanEvent[]> {
  if (!KIN_VAULT || !/^0x[0-9a-fA-F]{40}$/.test(addr)) return Promise.resolve([]);
  const key = addr.toLowerCase();
  const hit = cache.get(key);
  if (hit && Date.now() - hit.at < CACHE_MS) return hit.value;
  const value = fetchLoanEvents(KIN_VAULT, key, options.signal);
  cache.set(key, { at: Date.now(), value });
  value.catch(() => cache.delete(key));
  return value;
}

async function fetchLoanEvents(vault: Address, borrower: string, signal?: AbortSignal): Promise<LoanEvent[]> {
  const toBlock = Number(await publicClient.getBlockNumber());
  const base = { address: vault, fromBlock: DEPLOY_BLOCK, toBlock, signal };
  const pages = await Promise.all(LOAN_EVENT_NAMES.map((n) => getLogs({ ...base, topic0: loanTopic(n) })));
  return decodeLoanLogs(pages.flat(), borrower);
}
