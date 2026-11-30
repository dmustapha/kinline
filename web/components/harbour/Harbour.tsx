// File: web/components/harbour/Harbour.tsx
// The harbour: pilings, pier, the three rules, the water and the floats. board = every loan (landing, /loans);
// loan = one loan at full size (/loan/[addr]). Geometry verbatim from proposals-v2/concept-1-landing.html (board) and
// concept-1-flow.html (loan). No axes, no gridlines: it must never read as a chart.
"use client";

import Link from "next/link";
import { useId } from "react";
import { Float } from "./Float";
import { HandHold } from "./HandHold";
import { Cleat, Rope } from "./Rope";
import { BOARD_SCALE, LOAN_SCALE, boardOrder, boardXs, describeLoan, floatTopY, floatY, hfText, ropeTied, yFor, zoneFor } from "./geometry";
import css from "./harbour.module.css";
import type { HarbourProps, LoanFloat, WaterScale } from "./types";

const WAVE = (x0: number, x1: number, y: number) => {
  const w = (x1 - x0) / 4;
  return `M${x0} ${y} C${x0 + w * 0.5} ${y - 6} ${x0 + w} ${y + 6} ${x0 + w * 1.5} ${y} S${x0 + w * 2.5} ${y - 6} ${x0 + w * 3} ${y} S${x1 - w * 0.25} ${y - 4} ${x1} ${y}`;
};

function Rules({ s, x0, x1, labelX, trigger, target }: { s: WaterScale; x0: number; x1: number; labelX: number; trigger: number; target: number }) {
  const lineY = yFor(trigger, s);
  const targetY = yFor(target, s);
  return (
    <g>
      <rect x={x0} y={targetY} width={x1 - x0} height={lineY - targetY} className="fill-sodium" fillOpacity=".045" />
      <path d={`M${x0} ${targetY - 2}H${x1}M${x0} ${targetY + 2}H${x1}`} className="stroke-emerald" strokeWidth="1.3" />
      <path d={`M${x0} ${lineY}H${x1}`} className="stroke-garnet-rule" strokeWidth="8" opacity=".12" />
      <path d={`M${x0} ${lineY}H${x1}`} className="stroke-garnet-rule" strokeWidth="1.8" />
      <text x={labelX} y={targetY + 5} className="hb-label fill-emerald" fontSize="14.5" fontWeight="500">{target} target</text>
      <text x={labelX} y={lineY + 5} className="hb-label fill-garnet" fontSize="14.5" fontWeight="600">{trigger} rescue line</text>
      <text x={labelX} y={s.waterY + 5} className="hb-label fill-foam" fontSize="14.5">1.0 the water</text>
      <text x={labelX} y={s.waterY + 23} className="hb-label fill-faint" fontSize="13">below it, anyone</text>
      <text x={labelX} y={s.waterY + 40} className="hb-label fill-faint" fontSize="13">may liquidate</text>
    </g>
  );
}

function Water({ id, s, x0, x1, bottom }: { id: string; s: WaterScale; x0: number; x1: number; bottom: number }) {
  return (
    <g>
      <defs><linearGradient id={`w${id}`} x1="0" y1="0" x2="0" y2="1"><stop offset="0" className="hb-stop-water" /><stop offset="1" className="hb-stop-water-end" /></linearGradient></defs>
      <path d={`${WAVE(x0, x1, s.waterY)} V${bottom} H${x0}Z`} fill={`url(#w${id})`} />
      <path d={WAVE(x0, x1, s.waterY)} fill="none" className="stroke-foam" strokeOpacity=".6" strokeWidth="1.3" />
      <g fill="none" className="stroke-sodium">
        <path d={WAVE(x0, x1, s.waterY + 20)} strokeOpacity=".16" /><path d={WAVE(x0, x1, s.waterY + 42)} strokeOpacity=".1" /><path d={WAVE(x0, x1, s.waterY + 66)} strokeOpacity=".06" />
      </g>
    </g>
  );
}

function Pilings({ id, x0, x1, top, bottom }: { id: string; x0: number; x1: number; top: number; bottom: number }) {
  return (
    <g>
      <defs><linearGradient id={`p${id}`} x1="0" x2="1"><stop offset="0" className="hb-stop-pile-edge" /><stop offset=".5" className="hb-stop-pile" /><stop offset="1" className="hb-stop-pile-edge" /></linearGradient></defs>
      <rect x={x0 - 16} y={top} width="16" height={bottom - top} fill={`url(#p${id})`} />
      <rect x={x1} y={top} width="16" height={bottom - top} fill={`url(#p${id})`} />
      <rect x={x0 - 22} y={top + 6} width={x1 - x0 + 44} height="12" rx="2" className="fill-pier stroke-line" />
    </g>
  );
}

/** Board foot note: the one honest sentence about the loan nearest the water, when nothing can be pressed for it. */
function boardNote(loans: LoanFloat[], trigger: number, target: number): string | null {
  const low = loans[0];
  if (!low) return null;
  const zone = zoneFor(low.hf, trigger, target);
  if (zone !== "under-line" && zone !== "underwater") return null;
  if (!ropeTied(low.rope)) return "Under the line, and no backer tied on: nothing for a rescue to spend yet.";
  if (low.hold === "lit") return "Under the line with a pledge tied on: anyone can press Rescue now.";
  return null;
}

function BoardFloat({ l, x, settle, delay, hrefFor, trigger, target }: { l: LoanFloat; x: number; settle: boolean; delay: number; hrefFor?: (a: string) => string; trigger: number; target: number }) {
  const s = BOARD_SCALE;
  const y = floatY(l.hf, s);
  const top = floatTopY(l.hf, s);
  const tied = ropeTied(l.rope);
  const body = (
    <g>
      {hrefFor ? <rect className={css.hit} x={x - 26} y={y - 46} width="150" height="80" rx="14" /> : null}
      <Cleat x={x} y={42} tied={tied} />
      <Rope state={l.rope} x={x} pierY={42} floatY={top} pledgeLeft={l.pledgeLeft} draw={settle} delay={delay} />
      <Float hf={l.hf} x={x} scale={s} address={l.address} settle={settle} delay={delay} trigger={trigger} target={target} />
      {l.hold && l.hold !== "dark" && tied ? <HandHold state={l.hold} cx={x} cy={(51 + top) / 2} cooldownFraction={l.cooldownFraction} /> : null}
    </g>
  );
  if (!hrefFor) return body;
  return <Link href={hrefFor(l.address)} aria-label={describeLoan(l, trigger, target)} className={css.link}>{body}</Link>;
}

function Board({ id, loans, settle, hrefFor, trigger, target }: { id: string; loans: LoanFloat[]; settle: boolean; hrefFor?: (a: string) => string; trigger: number; target: number }) {
  const s = BOARD_SCALE;
  const sorted = boardOrder(loans);
  const xs = boardXs(sorted.length);
  const anyRope = sorted.some((l) => ropeTied(l.rope));
  const note = boardNote(sorted, trigger, target);
  return (
    <svg viewBox="0 0 780 560" className="block h-auto w-full overflow-visible" aria-hidden={hrefFor ? undefined : true}>
      <Pilings id={id} x0={30} x1={618} top={30} bottom={550} />
      <text x="44" y="26" className="hb-label fill-dim" fontSize="13">{anyRope ? "Where a backer ties on." : "Where a backer ties on. Empty today."}</text>
      <rect x="30" y="96" width="588" height="74" className="fill-emerald" fillOpacity=".035" />
      <text x="652" y="128" className="hb-label fill-emerald" fontSize="14" fontWeight="500">far above 3</text>
      <text x="652" y="146" className="hb-label fill-faint" fontSize="13">not to scale</text>
      <path d="M30 188 l8 -6 l8 12 l8 -12 l8 12 l8 -6 H618" fill="none" className="stroke-line-strong" strokeDasharray="3 4" />
      <text x="652" y="192" className="hb-label fill-faint" fontSize="13">scale breaks here</text>
      <Rules s={s} x0={30} x1={618} labelX={652} trigger={trigger} target={target} />
      <Water id={id} s={s} x0={30} x1={618} bottom={560} />
      {sorted.map((l, i) => (
        <BoardFloat key={l.address} l={l} x={xs[i] ?? 100} settle={settle} delay={i * 140} hrefFor={hrefFor} trigger={trigger} target={target} />
      ))}
      {note ? <text x="44" y="552" className="hb-label fill-garnet" fontSize="14">{note}</text> : null}
    </svg>
  );
}

/** Where the pier sits on the one-loan drawing: the proof's 215, raised only when a healthy float needs the room. */
export function loanPierY(hf: number | null): number {
  return Math.min(215, floatTopY(hf, LOAN_SCALE, "loan") - 62);
}

function Clearance({ x, y, hf }: { x: number; y: number; hf: number }) {
  const s = LOAN_SCALE;
  return (
    <g className="stroke-garnet" strokeWidth="1.2">
      <path d={`M${x - 70} ${y}V${s.waterY}M${x - 76} ${y}h12M${x - 76} ${s.waterY}h12`} />
      <text x={x - 82} y={(y + s.waterY) / 2 + 4} textAnchor="end" className="hb-num fill-garnet" stroke="none" fontSize="14">{`${(hf - 1).toFixed(2)} above`}</text>
      <text x={x - 82} y={(y + s.waterY) / 2 + 21} textAnchor="end" className="hb-num fill-garnet" stroke="none" fontSize="14">the water</text>
    </g>
  );
}

function OneLoan({ id, loan, settle, trigger, target }: { id: string; loan: LoanFloat; settle: boolean; trigger: number; target: number }) {
  const s = LOAN_SCALE;
  const x = 320;
  const zone = zoneFor(loan.hf, trigger, target);
  const y = floatY(loan.hf, s, "loan");
  const top = floatTopY(loan.hf, s, "loan");
  const pierY = loanPierY(loan.hf);
  const tied = ropeTied(loan.rope);
  const minY = pierY - 49;
  return (
    <svg viewBox={`0 ${minY} 760 ${750 - minY}`} className="block h-auto w-full" aria-hidden="true">
      <Pilings id={id} x0={60} x1={580} top={pierY - 11} bottom={764} />
      <Cleat x={x} y={pierY} tied={tied} r={11} />
      {tied ? null : <text x="340" y={pierY - 17} className="hb-label fill-dim" fontSize="14">No backer has tied on</text>}
      <Rope state={loan.rope} x={x} pierY={pierY} floatY={top} pledgeLeft={loan.pledgeLeft} draw={settle} />
      {loan.rope === "none" && top - pierY > 70 ? <text x="330" y={pierY + 47} className="hb-label fill-faint" fontSize="13">a pledge would hang here</text> : null}
      {zone === "far-above" || (loan.hf ?? 0) > 1.6 ? <text x="614" y={y + 4} className="hb-label fill-faint" fontSize="13">above 1.6, not to scale</text> : null}
      <Rules s={s} x0={60} x1={580} labelX={614} trigger={trigger} target={target} />
      <Water id={id} s={s} x0={60} x1={580} bottom={750} />
      <text x="80" y="700" className="hb-label fill-faint" fontSize="13.5">Below 1.0, QIELend lets anyone liquidate. That has never happened on QIELend yet.</text>
      {zone === "under-line" && loan.hf !== null ? <Clearance x={x} y={y} hf={loan.hf} /> : null}
      <Float hf={loan.hf} x={x} scale={s} size="loan" showValue={false} settle={settle} trigger={trigger} target={target} />
      {loan.hf !== null ? <text x="364" y={y - 4} className="hb-num fill-text" fontSize="40">{hfText(loan.hf)}</text> : null}
      <text x="366" y={y + 20} className="hb-label fill-dim" fontSize="14">{loan.hf === null ? "no trustworthy reading right now" : "how close this loan is to the edge"}</text>
      {loan.hold && tied ? <HandHold state={loan.hold} cx={x} cy={(pierY + 11 + top) / 2} r={20} cooldownFraction={loan.cooldownFraction} /> : null}
    </svg>
  );
}

export function Harbour({ loans, mode, label, settle = false, hrefFor, trigger = 1.25, target = 1.5 }: HarbourProps) {
  const id = useId().replace(/:/g, "");
  const first = loans[0];
  return (
    <figure role={hrefFor ? "group" : "img"} aria-label={label} className="relative">
      {mode === "board" || !first
        ? <Board id={id} loans={loans} settle={settle} hrefFor={hrefFor} trigger={trigger} target={target} />
        : <OneLoan id={id} loan={first} settle={settle} trigger={trigger} target={target} />}
    </figure>
  );
}
