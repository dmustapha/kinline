// File: web/components/harbour/HandHold.tsx
// The Rescue control on the rope. lit = sodium ring with a halo that breathes three times and stops; cooldown = grey
// ring with a static sodium arc at its true elapsed fraction (recomputed by the caller, so reduced motion stays truthful);
// dark = a hairline ring, nothing to press. Shape differs by state, not only colour.
"use client";

import type { HandHoldProps } from "./types";

export function HandHold({ state, cx, cy, r = 17, cooldownFraction = 0, label = false }: HandHoldProps) {
  const circumference = 2 * Math.PI * r;
  const filled = Math.max(0.03, Math.min(1, cooldownFraction)) * circumference;
  const lit = state === "lit";
  return (
    <g transform={`translate(${cx} ${cy})`}>
      {lit ? <circle r={r * 1.3} fill="none" className="hold-glow stroke-sodium" strokeOpacity=".2" strokeWidth={r * 0.26} /> : null}
      <circle r={r} className={`fill-sheet ${lit ? "stroke-sodium" : "stroke-line-strong"}`} strokeWidth="2.4"
        strokeOpacity={state === "dark" ? 0.5 : 1} strokeDasharray={state === "dark" ? "3 4" : undefined} />
      {lit ? <circle r={r * 0.62} className="fill-sodium" fillOpacity=".14" /> : null}
      {state === "cooldown" ? (
        <>
          <circle r={r} fill="none" className="stroke-sodium" strokeWidth="2.4" strokeLinecap="round" strokeDasharray={`${filled} ${circumference}`} transform="rotate(-90)" />
          <circle r="2" cy={-r} className="fill-sodium" transform={`rotate(${Math.min(1, cooldownFraction) * 360})`} />
        </>
      ) : null}
      {label ? <text y="5" textAnchor="middle" className={`hb-label ${lit ? "fill-sodium" : "fill-faint"}`} fontSize="13" fontWeight="600">Rescue</text> : null}
    </g>
  );
}
