// File: web/components/LedgerLine.tsx
// THE SIGNATURE: the Ledger Line. In bookkeeping a single rule marks a running figure and a double rule marks a settled
// total. Here the loan's health is an inked trace; the 1.25 rescue line is the single garnet rule, the 1.5 target is the
// emerald double rule, the backer's pledge is the amber reserve hung above the loan, tied to it by the kin thread.
// The landing strip performs one rescue (dip, thread goes taut, pledge drains, nib lifts the trace to the double rule,
// a receipt stub is stamped) within 2 seconds, then holds. Geometry: design/DESIGN.md section 4 (verbatim point lists).
"use client";

import { useState } from "react";
import { TARGET_HF, TRIGGER_HF } from "@/lib/config";

const TRACE_BEFORE = "M0 83 C60 86 100 92 120 97 S200 112 240 118 S320 138 360 146 S440 166 480 174.5 S540 190 560 195 S590 208 600 212.5 S628 223 640 226.5 L652 226.5";
const TRACE_LIFT = "M652 226.5 L652 125";
const TRACE_AFTER = "M652 125 C700 127 730 129 760 128.5 S860 122 900 121.5 S1000 125 1040 125 S1140 120 1200 118";

/** y in the 0 0 1200 320 viewBox for a health value: y = 300 - (hf - 1.0) * 350. */
export const hfToY = (hf: number) => 300 - (hf - 1) * 350;

/** The brand mark: a trace that dips, is lifted, and lands on the settled double rule. Used in the header and favicon. */
export function LedgerMark({ className = "" }: { className?: string }) {
  return (
    <svg aria-hidden="true" viewBox="0 0 32 32" className={className}>
      <path d="M3 9 L3 23" className="stroke-line-strong" strokeWidth="1" />
      <path d="M5 13 C9 15 12 19 15 21 L15 10 C19 10 24 10 29 9" fill="none" className="stroke-amber" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M5 12.5 H29 M5 7.5 H29" className="stroke-emerald" strokeWidth="1" opacity="0.9" />
      <path d="M5 19 H29" className="stroke-garnet" strokeWidth="1" opacity="0.9" />
    </svg>
  );
}

function RuleLabels() {
  return (
    <>
      <div aria-hidden="true" className="rule-double ll-bleed ll-at-target" />
      <div aria-hidden="true" className="rule-single ll-bleed ll-at-line" />
      <p className="ll-at-target absolute left-0 pt-2.5 text-base text-emerald">{TARGET_HF} target: settled</p>
      <p className="ll-at-line absolute left-0 pt-2 text-base text-garnet">{TRIGGER_HF} rescue line</p>
    </>
  );
}

const GHOST = "M640 226.5 C690 236 740 248 800 262";

function StripDrawing() {
  return (
    <svg viewBox="0 0 1200 260" preserveAspectRatio="xMidYMid slice" className="absolute inset-0 size-full overflow-visible" role="img"
      aria-label={`Illustration: a loan's health line dips under the ${TRIGGER_HF} rescue line; the backer's pledge repays part of the loan and hauls the line back to the ${TARGET_HF} target, with a receipt. Without a pledge it would keep sinking.`}>
      <path className="ll-ghost" d={GHOST} />
      <text x="700" y="250" className="ll-ghost-label">without a pledge, it keeps sinking</text>
      <rect className="ll-reserve" x="624" y="6" width="56" height="96" rx="3" />
      <rect className="ll-reserve-fill" x="624" y="6" width="56" height="96" rx="3" />
      <text x="694" y="30" className="ll-reserve-label">the backer&apos;s pledge</text>
      <path className="ll-trace ll-a" pathLength={1} d={TRACE_BEFORE} />
      <path className="ll-trace ll-trace-lift ll-b" pathLength={1} d={TRACE_LIFT} />
      <path className="ll-trace ll-c" pathLength={1} d={TRACE_AFTER} />
      <line className="ll-cord" x1="652" y1="102" x2="652" y2="226.5" />
      <circle className="ll-cross" cx="600" cy="212.5" r="5" />
      <g className="ll-nib-g">
        <circle className="ll-nib-ring" cx="652" cy="226.5" r="11" />
        <circle className="ll-nib" cx="652" cy="226.5" r="5" />
      </g>
      <g className="ll-stub">
        <rect x="668" y="140" width="128" height="32" rx="2" />
        <text x="679" y="161">repaid 0.0456</text>
      </g>
    </svg>
  );
}

/** Landing hero strip: full bleed, the two rules run off both edges of the page (figure fused with field). It performs one
 * rescue on arrival (2.2s) and then holds; Replay remounts it to perform again. */
export function LedgerStrip({ rescueTxHref }: { rescueTxHref: string | null }) {
  const [run, setRun] = useState(0);
  return (
    <figure key={run} className="ll-strip relative">
      <div className="ground-lamp bleed-x px-4 py-6 sm:px-6 sm:py-8">
        <div className="ll-frame relative mx-auto max-w-6xl">
          <RuleLabels />
          <StripDrawing />
        </div>
      </div>
      <figcaption className="ll-caption mt-5">
        <p className="ll-step ll-step-1 border-l-2 border-line pl-3 text-sm text-faint">The loan dips under the {TRIGGER_HF} line.</p>
        <p className="ll-step ll-step-2 border-l-2 border-line pl-3 text-sm text-faint">Anyone presses Rescue. The pledge repays part of the loan.</p>
        <p className="ll-step ll-step-3 border-l-2 border-emerald pl-3 text-sm text-text">The loan is back at {TARGET_HF}, with a receipt on chain.</p>
        <button type="button" onClick={() => setRun((n) => n + 1)} className="btn btn-ghost justify-self-start text-xs">Replay</button>
      </figcaption>
      <p className="mt-4 text-sm text-dim">
        An illustration of the rule, not a live loan. The one real rescue so far, between our own TEAM wallets, repaid 0.04564 QUSDC
        {rescueTxHref ? <> (<a href={rescueTxHref} target="_blank" rel="noreferrer">see the transaction</a>)</> : null}.
      </p>
    </figure>
  );
}
