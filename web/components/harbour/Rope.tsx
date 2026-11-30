// File: web/components/harbour/Rope.tsx
// The pledge as a rope from the pier cleat to the float. State matrix: DESIGN-V2/DESIGN.md "Rope".
"use client";

import type { RopeProps } from "./types";

export function Cleat({ x, y, tied, r = 8 }: { x: number; y: number; tied: boolean; r?: number }) {
  return tied
    ? <circle cx={x} cy={y} r={r} className="fill-sodium" />
    : <circle cx={x} cy={y} r={r} className="fill-ground stroke-cleat" strokeWidth="1.4" strokeDasharray="2.5 3" />;
}

export function Rope({ state, x, pierY, floatY, pledgeLeft }: RopeProps) {
  const top = pierY + 9;
  if (state === "none") return <path d={`M${x} ${top}V${floatY - 4}`} className="stroke-line" strokeDasharray="2 6" />;
  if (state === "released") {
    return (
      <g className="stroke-strand-home" fill="none" strokeWidth="3">
        <ellipse cx={x - 40} cy={pierY + 8} rx="20" ry="7" /><ellipse cx={x - 40} cy={pierY + 2} rx="16" ry="6" />
      </g>
    );
  }
  const end = state === "spent" ? floatY - (floatY - top) * 0.15 : floatY;
  const slack = state === "pending" || state === "expired";
  const d = slack ? `M${x} ${top} C${x + 34} ${top + (end - top) * 0.45} ${x + 34} ${end - (end - top) * 0.3} ${x} ${end}` : `M${x} ${top}V${end}`;
  return (
    <g>
      <path d={d} fill="none" className="stroke-rope" strokeWidth="4" strokeDasharray={state === "expired" ? "10 4 2 4" : undefined} />
      {slack ? null : <path d={d} fill="none" className="stroke-rope-shade" strokeWidth="4" strokeDasharray="3 5" />}
      {pledgeLeft ? <text x={x + 14} y={top + 40} className="hb-num fill-dim" fontSize="12">{state === "spent" ? `left ${pledgeLeft}` : `pledge ${pledgeLeft}`}</text> : null}
    </g>
  );
}
