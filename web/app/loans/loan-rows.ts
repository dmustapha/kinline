// File: web/app/loans/loan-rows.ts
// Pure helpers for /loans: one row per open QIELend loan, read from the vault (previewRescue + pledges), ordered under
// the line first, described in one plain sentence. No React, no fetching: the board component feeds them chain reads.
import { isAddress } from "viem";
import { formatUsdc, healthFigure } from "@/lib/format";
import { healthReading, pledgeState, type PledgeState, type PledgeView } from "@/lib/vault";
import type { RopeState } from "@/components/harbour";

export type RowKind = "underwater" | "under" | "near" | "safe" | "far" | "unread" | "no-loan";

export interface LoanRow {
  address: string;
  kind: RowKind;
  /** Health cut (never rounded) to two decimals, or null when there is no trustworthy reading. */
  hf: number | null;
  /** Dollar debt, formatted ("0.0597"), or null with no loan. */
  debt: string | null;
  pledge: PledgeState;
}

export type LoanFilter = "all" | "under" | "backable";

export const FILTERS: { id: LoanFilter; label: string }[] = [
  { id: "all", label: "All" },
  { id: "under", label: "Under the line" },
  { id: "backable", label: "No backer yet" },
];

export function filterFrom(value: string | null | undefined): LoanFilter {
  return value === "under" || value === "backable" ? value : "all";
}

/** One row from the vault's own reads. `trigger` is the read rule (1.25 deployed). */
export function rowFrom(address: string, preview: { hf: bigint; debt: bigint }, pledge: PledgeView, nowSeconds: number, triggerHf?: bigint): LoanRow {
  const reading = healthReading(preview.hf, preview.debt, triggerHf);
  const state = pledgeState(pledge, nowSeconds);
  if (reading.kind === "no-loan") return { address, kind: "no-loan", hf: null, debt: null, pledge: state };
  const debt = formatUsdc(preview.debt);
  if (reading.kind === "unreadable") return { address, kind: "unread", hf: null, debt, pledge: state };
  const hf = Number(healthFigure(reading.value));
  const kind: RowKind = reading.kind === "below-one" ? "underwater" : reading.kind === "below-line" ? "under" : hf < 1.5 ? "near" : hf > 3 ? "far" : "safe";
  return { address, kind, hf, debt, pledge: state };
}

const RANK: Record<RowKind, number> = { underwater: 0, under: 1, near: 2, safe: 3, far: 4, unread: 5, "no-loan": 6 };

/** Under the water first, then under the line, then by health rising; unreadable and closed loans last. */
export function sortRows(rows: LoanRow[]): LoanRow[] {
  return [...rows].sort((a, b) => RANK[a.kind] - RANK[b.kind] || (a.hf ?? 0) - (b.hf ?? 0) || a.address.localeCompare(b.address));
}

export const isOpen = (r: LoanRow) => r.kind !== "no-loan";
export const isUnder = (r: LoanRow) => r.kind === "under" || r.kind === "underwater";
/** A loan a stranger can back today: it has debt and nobody has tied a pledge to it. */
export const isBackable = (r: LoanRow) => isOpen(r) && r.pledge === "none";

export function filterRows(rows: LoanRow[], filter: LoanFilter): LoanRow[] {
  if (filter === "under") return rows.filter(isUnder);
  if (filter === "backable") return rows.filter(isBackable);
  return rows;
}

const PLACE: Record<RowKind, string> = {
  underwater: "below the water",
  under: "under the line",
  near: "above the line, short of the target",
  safe: "above the line",
  far: "far above the line",
  unread: "",
  "no-loan": "",
};

const BACKER: Record<PledgeState, string> = {
  none: "no backer yet",
  pending: "a backer has tied on, not active yet",
  active: "backed, the pledge is active",
  expired: "the pledge has expired",
};

/** The plain state of one loan: "1.13, under the line, no backer yet". */
export function rowSentence(r: LoanRow): string {
  if (r.kind === "no-loan") return r.pledge === "none" ? "No loan open now" : `No loan open now, ${BACKER[r.pledge]}`;
  if (r.kind === "unread" || r.hf === null) return `Health not shown right now, ${BACKER[r.pledge]}`;
  return `${healthFigure(r.hf)}, ${PLACE[r.kind]}, ${BACKER[r.pledge]}`;
}

export function ropeFromPledge(p: PledgeState): RopeState {
  return p === "active" ? "active" : p === "pending" ? "pending" : p === "expired" ? "expired" : "none";
}

/** The one-sentence summary over the board. Counts are addresses; the market is not Kinline's users. */
export function boardSentence(rows: LoanRow[], block: number | null): string {
  const open = rows.filter(isOpen);
  const under = open.filter(isUnder).length;
  const backed = open.filter((r) => r.pledge !== "none").length;
  const at = block ? ` at block ${block.toLocaleString("en-US")}` : "";
  const n = open.length;
  if (n === 0) return `No open QIELend loan was found${at}.`;
  const loans = `${n} open ${n === 1 ? "loan" : "loans"} on QIELend${at}`;
  const underText = under === 0 ? "No loan is under the line right now" : `${under} ${under === 1 ? "sits" : "sit"} under the rescue line`;
  const backedText = backed === 0 ? (n === 1 ? "It has no backer yet" : "None has a backer yet") : `${backed} ${backed === 1 ? "has" : "have"} a backer`;
  return `${loans}. ${underText}. ${backedText}.`;
}

/** Why a pasted address cannot be opened, in plain words; null when it is a valid address (or nothing is typed). */
export function pasteProblem(text: string): string | null {
  const t = text.trim();
  if (t === "") return null;
  if (isAddress(t)) return null;
  if (!/^0x/i.test(t)) return "That is not a wallet address. An address starts with 0x.";
  const rest = t.slice(2);
  if (/[^0-9a-f]/i.test(rest)) return "That is not a wallet address. After 0x it can only hold the digits 0 to 9 and the letters a to f.";
  if (rest.length !== 40) return `That is not a wallet address. It has ${rest.length} characters after 0x; an address has exactly 40.`;
  return "The capital letters do not match this address's checksum. Paste it again exactly as it was sent, or type it all in lower case.";
}
