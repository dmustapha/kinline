// File: web/components/LedgerLine.tsx
// THE SIGNATURE: the Ledger Line. In bookkeeping a single rule marks a running figure and a double rule marks a settled
// total. Here the loan's health is an inked trace; the 1.25 rescue line is the single garnet rule, the 1.5 target is the
// emerald double rule, the backer's pledge is the amber reserve hung above the loan, tied to it by the kin thread.
// The landing strip performs one rescue (dip, thread goes taut, pledge drains, nib lifts the trace to the double rule,
// a receipt stub is stamped) within 2 seconds, then holds. Geometry: design/DESIGN.md section 4 (verbatim point lists).
"use client";

import { useState } from "react";
import { TARGET_HF, TRIGGER_HF } from "@/lib/config";

const TRACE_BEFORE = "M0 83 C60 86 100 92 120 97 S200 112 240 118 S320 138 360 146 S440 166 480 174.5 S540 190 560 195 S590 208 600 212.5 S628 224 646 228";
const TRACE_LIFT = "M646 228 C662 229 670 196 684 166 S708 128 736 125";
const TRACE_AFTER = "M736 125 C780 127 820 128 860 126 S960 121 1040 124 S1140 120 1200 118";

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
      <p className="ll-at-target absolute right-0 hidden pt-2.5 text-right text-base text-emerald sm:block">{TARGET_HF} target, settled</p>
      <p className="ll-at-line absolute right-0 hidden pt-2 text-right text-base text-garnet sm:block">{TRIGGER_HF} rescue line</p>
    </>
  );
}

/** The backer's pledge as a hanging weighted tag (eye at the top, cord from its foot). */
const TAG = "M640 12 H664 L680 28 V100 Q680 104 676 104 H628 Q624 104 624 100 V28 Z";

const GHOST = "M646 228 C690 236 740 248 800 262 S880 300 920 330";

function StripDrawing() {
  return (
    <svg viewBox="0 0 1200 260" preserveAspectRatio="xMidYMid slice" className="absolute inset-0 size-full" role="img"
      aria-label={`Illustration: a loan's health line dips under the ${TRIGGER_HF} rescue line; the backer's pledge repays part of the loan and hauls the line back to the ${TARGET_HF} target, with a receipt. Without a pledge it would keep sinking.`}>
      <path className="ll-ghost" d={GHOST} />
      <text x="628" y="252" textAnchor="end" className="ll-ghost-label">without a pledge, it sinks</text>
      <defs><clipPath id="ll-tag-clip"><path d={TAG} /></clipPath></defs>
      <path className="ll-reserve" d={TAG} />
      <g clipPath="url(#ll-tag-clip)"><rect className="ll-reserve-fill" x="620" y="10" width="64" height="96" /></g>
      <circle className="ll-eye" cx="652" cy="24" r="4.5" />
      <text x="612" y="30" textAnchor="end" className="ll-reserve-label">the backer&apos;s pledge</text>
      <path className="ll-trace ll-a" pathLength={1} d={TRACE_BEFORE} />
      <path className="ll-cord-slack" d="M652 104 C708 150 596 192 646 228" />
      <line className="ll-cord" x1="652" y1="104" x2="646" y2="228" />
      <path className="ll-trace ll-trace-lift ll-b" pathLength={1} d={TRACE_LIFT} />
      <path className="ll-trace ll-c" pathLength={1} d={TRACE_AFTER} />
      <circle className="ll-cross" cx="600" cy="212.5" r="5" />
      <g className="ll-clasp">
        <path className="ll-shackle" d="M634 214 V228 A12 12 0 0 0 658 228 V214" />
        <path className="ll-shackle-pin" d="M630 214 H662" />
      </g>
      <circle className="ll-settle" cx="736" cy="125" r="5.5" />
      <g className="ll-stub">
        <rect x="476" y="134" width="134" height="32" rx="2" />
        <path className="ll-perf" d="M487 137 V163" />
        <text x="495" y="155">repaid 0.0456</text>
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
      <div className="ground-lamp bleed-x overflow-hidden px-4 py-3 sm:px-6 sm:py-4">
        <div className="ll-frame relative mx-auto max-w-6xl">
          <RuleLabels />
          <StripDrawing />
        </div>
      </div>
      <ul className="mt-3 flex flex-wrap justify-center gap-x-5 text-xs text-dim sm:hidden">
        <li className="flex items-center gap-1.5"><span aria-hidden="true" className="inline-block h-0 w-4 border-t border-garnet" />{TRIGGER_HF} rescue line</li>
        <li className="flex items-center gap-1.5"><span aria-hidden="true" className="inline-block h-1 w-4 border-y border-emerald" />{TARGET_HF} target, settled</li>
        <li className="flex items-center gap-1.5"><span aria-hidden="true" className="inline-block h-0 w-4 border-t border-dashed border-garnet" />without a pledge, it sinks</li>
      </ul>
      <figcaption className="ll-caption mt-5">
        <p className="ll-step ll-step-1 border-l-2 border-line pl-3 text-sm text-faint">The loan dips under the {TRIGGER_HF} line.</p>
        <p className="ll-step ll-step-2 border-l-2 border-line pl-3 text-sm text-faint">Anyone presses Rescue. The pledge repays part of the loan.</p>
        <p className="ll-step ll-step-3 border-l-2 border-emerald pl-3 text-sm text-text">The loan is back at {TARGET_HF}, with a receipt on chain.</p>
        <button type="button" onClick={() => setRun((n) => n + 1)} className="btn btn-ghost justify-self-start text-xs">Replay</button>
      </figcaption>
      <p className="mt-4 text-sm text-dim">
        An illustration of the rule, not a live loan. The one real rescue so far, between our own TEAM wallets, repaid 0.04564 dollars (QUSDC)
        {rescueTxHref ? <> (<a href={rescueTxHref} target="_blank" rel="noreferrer" className="inline-flex min-h-11 items-center">see the transaction</a>)</> : null}.
      </p>
      <p className="text-sm text-dim">New to QIE? <a href="/evidence#add-chain" className="inline-flex min-h-11 items-center">Add QIE Mainnet to your wallet</a> first.</p>
    </figure>
  );
}
