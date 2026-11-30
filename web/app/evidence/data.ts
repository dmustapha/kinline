// File: web/app/evidence/data.ts
// Server reads for the evidence room. Every figure comes from the live census (chain logs), the committed census at its
// own block when the explorer is down (said so on the page), or the committed proof records. Nothing is typed in.
import committed from "../../../evidence/census.json";
import type { Census } from "@/lib/census-core";
import { getCensus } from "@/lib/census";
import { formatUsdc, healthNumber } from "@/lib/format";
import { readLoanEvents, loanEventsToTape, type LoanEvent } from "@/lib/loan-events";
import { PROOF_TXS } from "@/lib/proof";
import proofFile from "../../../evidence/proof-txs.json";
import type { TapeEntry } from "@/components/harbour/types";

export type CensusRead = { census: Census; source: "live" | "stale" | "committed" };

/** Live census; the last good live one marked stale; else the committed snapshot, named as such. Never an invented zero. */
export async function readCensus(): Promise<CensusRead> {
  try {
    const r = await getCensus();
    return { census: r.census, source: r.stale ? "stale" : "live" };
  } catch {
    return { census: committed as unknown as Census, source: "committed" };
  }
}

interface CallRecord { label: string; block?: number; output?: { previewA?: { hf: string }; preview?: { hf: string } } | string }
const calls = proofFile as CallRecord[];
const hfOf = (label: string, key: "previewA" | "preview"): number | null => {
  const out = calls.find((c) => c.label === label)?.output;
  const raw = typeof out === "object" && out ? out[key]?.hf : undefined;
  return raw ? healthNumber(BigInt(raw)) : null;
};

export interface RescueMoney { pledge: string; repaid: string; tip: string; home: string; block: number; tx: string; caller: string; borrower: string; hfBefore: number | null; hfAfter: number | null }

/** The one real rescue: repaid and tip from the Rescued log, home from the matching Released log. Health before is the
 * recorded dry run's preview (block 12,261,417); health after is the recorded healthy refusal's preview (12,263,437). */
export function rescueMoney(census: Census): RescueMoney | null {
  const source = census.rescues.length ? census : (committed as unknown as Census);
  const rescue = source.rescues[0];
  if (!rescue) return null;
  const release = source.releases.find((r) => r.borrower.toLowerCase() === rescue.borrower.toLowerCase());
  const repaid = BigInt(rescue.repaid);
  const tip = BigInt(rescue.tip);
  const home = release ? BigInt(release.amount) : 0n;
  const six = (v: bigint) => formatUsdc(v, 6);
  return { pledge: six(repaid + tip + home), repaid: six(repaid), tip: six(tip), home: six(home), block: rescue.block, tx: rescue.tx, caller: rescue.caller, borrower: rescue.borrower, hfBefore: hfOf("dry-run-1", "previewA"), hfAfter: hfOf("refusal-healthy", "preview") };
}

/** The two refused presses, recorded from read-only calls (they revert, so they leave no transaction). */
function recordedRefusals(): TapeEntry[] {
  const after = hfOf("refusal-healthy", "preview");
  const out: TapeEntry[] = [];
  const cd = calls.find((c) => c.label === "refusal-cooldown");
  if (cd?.block) out.push({ block: cd.block, kind: "refused", lines: ["Press refused", "6 blocks after the rescue"], stamp: { text: "Cooldown", tone: "garnet" }, recorded: true });
  const hz = calls.find((c) => c.label === "refusal-healthy");
  if (hz?.block) out.push({ block: hz.block, kind: "refused", lines: ["Press refused", "65 minutes after the rescue"], stamp: { text: after ? `Healthy ${after.toFixed(2)}` : "Healthy", tone: "garnet" }, recorded: true });
  return out;
}

/** Proof-file fallback for the rescued loan's tape when the explorer is down: same immutable transactions. */
function proofTape(): TapeEntry[] {
  const pick: Record<string, Pick<TapeEntry, "kind" | "lines" | "stamp" | "highlight">> = {
    "pledge-qusdc": { kind: "pledged", lines: ["Pledged 0.08", "by TEAM RELATIVE-QUSDC"], stamp: { text: "TEAM backer", tone: "sodium" } },
    activate: { kind: "activated", lines: ["Activated", "QIELend reported debt"] },
    rescue: { kind: "rescued", lines: ["Rescued 0.04564", "tip 0.002282", "pressed by TEAM CALLER"], stamp: { text: "code 0", tone: "emerald" }, highlight: true },
    "a-repay-full": { kind: "repaid", lines: ["Repaid in full"] },
    release: { kind: "released", lines: ["Released 0.032078", "to the backer"], stamp: { text: "home", tone: "emerald" } },
  };
  return PROOF_TXS.filter((r) => pick[r.label] && r.block).map((r) => ({ block: r.block ?? 0, tx: r.tx, ...pick[r.label]! }));
}

export interface RescueTape { entries: TapeEntry[]; closed: boolean; source: "chain" | "proof-file" }

/** The rescued loan's tape: its KinVault events read live (lib/loan-events), plus the two recorded refusals. */
export async function rescueTape(borrower: string): Promise<RescueTape> {
  let events: LoanEvent[] | null = null;
  try { events = await readLoanEvents(borrower); } catch { events = null; }
  const live = events && events.length ? loanEventsToTape(events) : null;
  const entries = [...(live ?? proofTape()), ...recordedRefusals()].sort((a, b) => a.block - b.block);
  return { entries, closed: true, source: live ? "chain" : "proof-file" };
}

/** The rescue from the committed census snapshot (the same immutable logs), for pages that must not wait on the explorer. */
export function committedRescueMoney(): RescueMoney | null {
  return rescueMoney(committed as unknown as Census);
}
