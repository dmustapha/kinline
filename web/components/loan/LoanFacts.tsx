// File: web/components/loan/LoanFacts.tsx
// The breadcrumb and stamp row above the stage, and the facts strip under it. Every value is a chain read.
"use client";

import Link from "next/link";
import { formatUsdc, healthFigure } from "@/lib/format";
import { healthCell, healthReading, type GuardView, type PledgeState, type PledgeView, type Preview, type RecordView, type VaultParams } from "@/lib/vault";
import { teamLabel } from "@/lib/team";
import { Chip, Facts } from "@/components/ui";
import { Who } from "@/components/Who";
import { PLEDGE_WORDS, recordWords } from "./loanState";

export function StampRow({ borrower, pstate, block }: { borrower: string; pstate: PledgeState; block: number | null }) {
  const team = teamLabel(borrower);
  return (
    <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3">
      <nav aria-label="Breadcrumb" className="flex items-center gap-3 text-sm text-dim">
        <Link href="/loans" className="inline-flex min-h-11 items-center text-dim no-underline hover:text-text">Loans near the line</Link>
        <span aria-hidden="true" className="text-faint">/</span>
        <span className="font-mono text-text" title={borrower}>{`${borrower.slice(0, 6)}...${borrower.slice(-4)}`}</span>
      </nav>
      <div className="flex flex-wrap gap-2">
        <Chip>{team ? `${team}, our own wallet` : "A QIELend loan"}</Chip>
        <Chip tone={pstate === "none" ? "bad" : pstate === "active" ? "good" : "neutral"}>{PLEDGE_WORDS[pstate]}</Chip>
        {block ? <Chip>Read at block <span className="ml-1 font-mono">{block.toLocaleString("en-US")}</span></Chip> : null}
      </div>
    </div>
  );
}

function healthWords(preview: Preview, guard: GuardView | null, params: VaultParams | null) {
  const r = healthReading(preview.hf, preview.debt, params?.triggerHf);
  if (!("value" in r)) return healthCell(preview, guard);
  const where = r.kind === "below-one" ? "under the water" : r.kind === "below-line" ? "under the line" : "above the line";
  return <><span className="font-mono text-lg">{healthFigure(r.value)}</span> {where}</>;
}

export function LoanFacts({ preview, pledge, record, cap, guard, params }: {
  preview: Preview; pledge: PledgeView; record: RecordView; cap: bigint | null; guard: GuardView | null; params: VaultParams | null;
}) {
  return (
    <div className="mt-7">
      <Facts items={[
        { term: "Loan", value: preview.debt === 0n ? "none right now" : <><span className="font-mono text-lg">{formatUsdc(preview.debt)}</span> dollars (QUSDC)</> },
        { term: "Health", value: healthWords(preview, guard, params) },
        { term: "Backer", value: pledge.amount === 0n ? "none yet" : <><Who address={pledge.backer} />, <span className="font-mono">{formatUsdc(pledge.amount)}</span> left</> },
        { term: "Pledge limit here", value: cap === null ? "reading" : <><span className="font-mono text-lg">{formatUsdc(cap)}</span> dollars</> },
        { term: "Record", value: recordWords(record.rescued, record.released) },
      ]} />
    </div>
  );
}
