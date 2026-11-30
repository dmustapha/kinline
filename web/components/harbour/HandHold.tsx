// File: web/components/harbour/HandHold.tsx
// The Rescue control on the rope: lit, cooling down (static arc at its true fraction), or dark.
"use client";

import type { HandHoldProps } from "./types";

export function HandHold({ state, cx, cy, r = 17, cooldownFraction = 0, label = false }: HandHoldProps) {
  const circumference = 2 * Math.PI * r;
  const filled = Math.max(0.03, Math.min(1, cooldownFraction)) * circumference;
  return (
    <g transform={`translate(${cx} ${cy})`}>
      <circle r={r} className={`fill-sheet ${state === "lit" ? "stroke-sodium" : "stroke-line-strong"}`} strokeWidth="2.4" strokeOpacity={state === "dark" ? 0.5 : 1} />
      {state === "lit" ? <circle r={r + r * 0.3} fill="none" className="hold-glow stroke-sodium" strokeOpacity=".2" strokeWidth={r * 0.26} /> : null}
      {state === "cooldown" ? <circle r={r} fill="none" className="stroke-sodium" strokeWidth="2.4" strokeDasharray={`${filled} ${circumference}`} transform="rotate(-90)" /> : null}
      {label ? <text y="5" textAnchor="middle" className={`hb-label ${state === "lit" ? "fill-sodium" : "fill-faint"}`} fontSize="13" fontWeight="600">Rescue</text> : null}
    </g>
  );
}
