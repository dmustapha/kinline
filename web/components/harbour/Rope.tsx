// File: web/components/harbour/Rope.tsx
// The pledge as a rope from the pier cleat to the float. Shape carries the state, never colour alone
// (DESIGN-V2/DESIGN.md "Rope"): none = dotted guide, pending = slack bow, active = taut twisted line, spent = taut and
// short of the float, expired = slack bow frayed at the float end, released = coiled on the pier.
"use client";

import type { CSSProperties } from "react";
import { ropeTension } from "./geometry";
import type { RopeProps } from "./types";
import css from "./harbour.module.css";

export function Cleat({ x, y, tied, r = 8 }: { x: number; y: number; tied: boolean; r?: number }) {
  return tied
    ? <g><circle cx={x} cy={y} r={r} className="fill-sodium" /><circle cx={x} cy={y} r={r * 0.38} className="fill-sodium-deep" /></g>
    : <circle cx={x} cy={y} r={r} className="fill-ground stroke-cleat" strokeWidth="1.4" strokeDasharray="2.5 3" />;
}

/** Three loose fibres where an expired rope has frayed at the float end. */
function Fray({ x, y }: { x: number; y: number }) {
  return (
    <g className="stroke-rope" strokeWidth="1.4" strokeLinecap="round" fill="none">
      <path d={`M${x} ${y}l-7 9`} /><path d={`M${x} ${y}l1 11`} /><path d={`M${x} ${y}l8 8`} />
    </g>
  );
}

/** The released rope, coiled on the pier beside the cleat. */
function Coil({ x, pierY }: { x: number; pierY: number }) {
  return (
    <g fill="none" strokeWidth="3">
      <ellipse cx={x - 40} cy={pierY + 8} rx="20" ry="7" className="stroke-strand-home-shade" />
      <ellipse cx={x - 40} cy={pierY + 2} rx="16" ry="6" className="stroke-strand-home" />
      <path d={`M${x - 24} ${pierY + 4}Q${x - 12} ${pierY + 2} ${x - 6} ${pierY}`} className="stroke-strand-home" />
    </g>
  );
}

export function Rope({ state, x, pierY, floatY, pledgeLeft, draw = false, delay = 0 }: RopeProps) {
  const top = pierY + 9;
  if (state === "none") return <path d={`M${x} ${top}V${floatY - 4}`} className="stroke-line-strong" strokeOpacity=".7" strokeDasharray="2 6" />;
  if (state === "released") return <Coil x={x} pierY={pierY} />;
  const tension = ropeTension(state);
  const slack = tension === "slack";
  const end = tension === "shortened" ? floatY - (floatY - top) * 0.15 : floatY;
  const sag = Math.min(46, (end - top) * 0.22);
  const d = slack
    ? `M${x} ${top} C${x + sag} ${top + (end - top) * 0.45} ${x + sag} ${end - (end - top) * 0.3} ${x} ${end}`
    : `M${x} ${top}V${end}`;
  const animate = draw && !slack;
  const style = animate ? ({ "--d": `${delay}ms` } as CSSProperties) : undefined;
  const caption = state === "spent" ? `left ${pledgeLeft}` : state === "expired" ? "expired" : `pledge ${pledgeLeft}`;
  return (
    <g style={style}>
      <path d={d} pathLength={animate ? 1 : undefined} fill="none" className={`stroke-rope ${animate ? css.draw : ""}`} strokeWidth="4" strokeLinecap="round"
        strokeDasharray={state === "expired" ? "10 4 2 4" : undefined} />
      {slack ? null : <path d={d} fill="none" className={`stroke-rope-shade ${animate ? css.appear : ""}`} strokeWidth="4" strokeDasharray="3 5" />}
      {state === "expired" ? <Fray x={x} y={end} /> : null}
      {state === "spent" ? <path d={`M${x - 5} ${end}h10`} className="stroke-rope" strokeWidth="2" strokeLinecap="round" /> : null}
      {pledgeLeft || state === "expired" ? (
        <text x={x + (slack ? sag + 10 : 14)} y={top + 40} className={`hb-num ${state === "expired" ? "fill-faint" : "fill-dim"}`} fontSize="12">{caption}</text>
      ) : null}
    </g>
  );
}
