// File: web/components/landing/HeroBoard.tsx
// The live market board in the hero: every open QIELend loan as a float at its real health, each a door to its loan
// page. A failed read says so plainly; it never draws an empty harbour as if nobody had a loan.
"use client";

import Link from "next/link";
import { Harbour, type LoanFloat } from "@/components/harbour";
import { shortAddress } from "@/lib/format";

const loanHref = (a: string) => `/loan/${a}`;
const fig = (hf: number) => (hf >= 100 ? hf.toFixed(1) : (Math.floor(hf * 100 + 1e-9) / 100).toFixed(2));

function boardSentence(loans: LoanFloat[], trigger: number): { aria: string; under: LoanFloat[]; backed: number } {
  const under = loans.filter((l) => l.hf !== null && l.hf < trigger);
  const backed = loans.filter((l) => l.rope !== "none" && l.rope !== "released").length;
  const parts = loans.map((l) => (l.hf === null ? `${shortAddress(l.address)} with no trustworthy reading` : `${shortAddress(l.address)} at ${fig(l.hf)}`));
  const aria = `${loans.length} open QIELend loans drawn as floats at their real health: ${parts.join(", ")}. ${under.length} under the ${trigger} rescue line. ${backed === 0 ? "None has a backer." : `${backed} ${backed === 1 ? "has" : "have"} a backer.`}`;
  return { aria, under, backed };
}

export function HeroBoard({ loans, block, stale, trigger = 1.25 }: { loans: LoanFloat[]; block: number; stale: boolean; trigger?: number }) {
  if (loans.length === 0) {
    return (
      <div className="record-empty">
        <p className="text-lg text-text">No loan is open on QIELend at block {block.toLocaleString("en-US")}.</p>
        <p className="mt-2 text-sm text-dim">Read from the chain just now. When someone borrows, their loan appears here at its real height.</p>
      </div>
    );
  }
  const { aria, under, backed } = boardSentence(loans, trigger);
  const lowest = under[0];
  return (
    <div>
      <Harbour mode="board" loans={loans} label={aria} block={block} hrefFor={loanHref} settle trigger={trigger} />
      <p className="mt-3 max-w-prose pl-1 text-sm text-dim">
        <strong className="font-medium text-text">{loans.length} open loans on QIELend, read from the chain at block {block.toLocaleString("en-US")}{stale ? " (the last good reading; the explorer is slow right now)" : ""}.</strong>{" "}
        {under.length === 0 ? "No loan is under the rescue line right now." : `${under.length === 1 ? "One sits" : `${under.length} sit`} under the rescue line.`}{" "}
        {backed === 0 ? "None has a backer yet, so today there is nothing anyone can press." : `${backed} ${backed === 1 ? "has" : "have"} a backer tied on.`} Higher means further from the water.
      </p>
      {lowest && lowest.hf !== null ? (
        <Link href={loanHref(lowest.address)} className="mt-1 inline-flex min-h-11 items-center gap-2 pl-1 text-sm no-underline">
          <span className="num text-garnet">{fig(lowest.hf)}</span>
          <span>Open the loan nearest the water, {shortAddress(lowest.address)}</span>
          <span aria-hidden="true">&rarr;</span>
        </Link>
      ) : null}
    </div>
  );
}

/** The census or the vault did not answer: an honest failure, never "no loans". */
export function HeroBoardDown() {
  return (
    <div role="status" className="record-empty">
      <p className="text-lg text-text">We could not read the open loans from the chain just now.</p>
      <p className="mt-2 max-w-prose text-sm text-dim">This is a failed read, not an empty market. The explorer or the QIE RPC did not answer in time. Try again in a minute, or open the list of loans directly.</p>
      <Link href="/loans" className="mt-2 inline-flex min-h-11 items-center no-underline">Open the loans near the line &rarr;</Link>
    </div>
  );
}
