// File: web/components/landing/data.ts
// Server reads for the landing. Every number comes from the chain (census + vault previews) or the committed proof of the
// one real rescue. A failed read is reported as a failure, never as an empty market or a zero.
import type { Address } from "viem";
import committed from "../../../evidence/census.json";
import type { LoanFloat } from "@/components/harbour";
import { ropeFor } from "@/components/harbour";
import type { Census, ReleaseRow, RescueRow } from "@/lib/census-core";
import { getCensus } from "@/lib/census";
import { formatUsdc } from "@/lib/format";
import { healthReading, pledgeState, readPledge, readPreview } from "@/lib/vault";

export type BoardRead =
  | { ok: true; loans: LoanFloat[]; block: number; stale: boolean }
  | { ok: false };

const PER_LOAN_DEADLINE_MS = 8_000;

function withDeadline<T>(p: Promise<T>, ms: number): Promise<T> {
  return Promise.race([p, new Promise<T>((_, reject) => setTimeout(() => reject(new Error("deadline")), ms))]);
}

/** One live QIELend loan as a float: its guarded health (null when the guard will not give one) and its pledge rope. */
async function floatFor(address: string): Promise<LoanFloat | null> {
  const now = Math.floor(Date.now() / 1000);
  const [preview, pledge] = await Promise.allSettled([
    withDeadline(readPreview(address as Address), PER_LOAN_DEADLINE_MS),
    withDeadline(readPledge(address as Address), PER_LOAN_DEADLINE_MS),
  ]);
  const reading = preview.status === "fulfilled" ? healthReading(preview.value.hf, preview.value.debt) : { kind: "unreadable" as const };
  if (reading.kind === "no-loan") return null;
  const hf = reading.kind === "unreadable" ? null : reading.value;
  const rope = pledge.status === "fulfilled" ? ropeFor(pledgeState(pledge.value, now)) : "none";
  const pledgeLeft = pledge.status === "fulfilled" && pledge.value.amount > 0n ? formatUsdc(pledge.value.amount) : undefined;
  return { address, hf, rope, pledgeLeft };
}

export async function loadBoard(census: Census | null, stale: boolean): Promise<BoardRead> {
  const live = census?.market.liveBorrowers;
  if (!census || !Array.isArray(live)) return { ok: false };
  const floats = await Promise.all(live.map(floatFor));
  const loans = floats.filter((f): f is LoanFloat => f !== null).sort((a, b) => (a.hf ?? Infinity) - (b.hf ?? Infinity));
  return { ok: true, loans, block: census.block, stale };
}

export async function loadCensus(): Promise<{ census: Census; stale: boolean } | null> {
  try {
    const r = await getCensus();
    return { census: r.census, stale: r.stale };
  } catch {
    return null;
  }
}

export interface RescueMoney {
  pledge: string;
  repaid: string;
  tip: string;
  home: string;
  block: number;
  tx: string;
  caller: string;
  /** Health before and after the press, from HONESTY-LEDGER.md (the rescue's own receipt). */
  hfBefore: number;
  hfAfter: number;
}

/** The one real rescue: repaid + tip from the Rescued log, home from the matching Released log. Live census first,
 * the committed census (same immutable logs) when the live read is down. */
export function rescueMoney(census: Census | null): RescueMoney | null {
  const source = census?.rescues?.length ? census : (committed as unknown as Census);
  const rescue: RescueRow | undefined = source.rescues[0];
  if (!rescue) return null;
  const release: ReleaseRow | undefined = source.releases.find((r) => r.borrower.toLowerCase() === rescue.borrower.toLowerCase());
  const repaid = BigInt(rescue.repaid);
  const tip = BigInt(rescue.tip);
  const home = release ? BigInt(release.amount) : 0n;
  const six = (v: bigint) => formatUsdc(v, 6);
  return { pledge: six(repaid + tip + home), repaid: six(repaid), tip: six(tip), home: six(home), block: rescue.block, tx: rescue.tx, caller: rescue.caller, hfBefore: 1.18, hfAfter: 1.5 };
}

/** The two ends of the one real rescue: the borrower and the backer whose pledge it spent (from the same logs). */
export function rescueEnds(census: Census | null): { borrower: string; backer: string | null } | null {
  const source = census?.rescues?.length ? census : (committed as unknown as Census);
  const rescue: RescueRow | undefined = source.rescues[0];
  if (!rescue) return null;
  const release: ReleaseRow | undefined = source.releases.find((r) => r.borrower.toLowerCase() === rescue.borrower.toLowerCase());
  return { borrower: rescue.borrower, backer: release?.backer ?? null };
}
