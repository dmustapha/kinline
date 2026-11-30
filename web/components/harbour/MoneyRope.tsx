// File: web/components/harbour/MoneyRope.tsx
// Where one pledge went: a twisted rope that splits into repaid (to the loan), tip (to the presser) and home (to the
// backer). Strand widths are proportional to the amounts. Geometry verbatim from concept-1-landing.html, band 2.
"use client";

import { useId } from "react";
import type { MoneyRopeProps } from "./types";

const width = (part: string, whole: string, max: number) => Math.max(2, (Number(part) / Math.max(Number(whole), 1e-12)) * max);

export function MoneyRope({ pledge, repaid, tip, home, hfBefore, hfAfter, label }: MoneyRopeProps) {
  const id = useId().replace(/:/g, "");
  return (
    <svg viewBox="0 0 800 300" role="img" aria-label={label} className="block h-auto w-full">
      <defs>
        <pattern id={`t${id}`} width="10" height="24" patternUnits="userSpaceOnUse" patternTransform="rotate(28)"><rect width="10" height="24" className="fill-rope" /><rect width="4" height="24" className="fill-rope-twist" /></pattern>
        <pattern id={`e${id}`} width="9" height="20" patternUnits="userSpaceOnUse" patternTransform="rotate(28)"><rect width="9" height="20" className="fill-strand-home" /><rect width="3.5" height="20" className="fill-strand-home-shade" /></pattern>
      </defs>
      <text x="6" y="118" className="hb-label fill-dim" fontSize="14">The pledge</text>
      <text x="6" y="196" className="hb-num fill-text" fontSize="24">{pledge}</text>
      <rect x="6" y="139" width="300" height="22" rx="11" fill={`url(#t${id})`} />
      <path d="M300 144 C380 144 400 70 480 70 H600" stroke={`url(#t${id})`} strokeWidth={width(repaid, pledge, 22)} fill="none" strokeLinecap="round" />
      <path d="M300 150 C380 150 420 150 600 150" className="stroke-sodium" strokeWidth={width(tip, pledge, 22)} fill="none" />
      <path d="M300 156 C380 156 400 230 480 230 H600" stroke={`url(#e${id})`} strokeWidth={width(home, pledge, 22)} fill="none" strokeLinecap="round" />
      <text x="616" y="66" className="hb-num fill-text" fontSize="21">{repaid}</text><text x="616" y="88" className="hb-label fill-dim" fontSize="14">repaid into the loan</text>
      <text x="616" y="148" className="hb-num fill-sodium" fontSize="21">{tip}</text><text x="616" y="170" className="hb-label fill-dim" fontSize="14">tip to whoever pressed</text>
      <text x="616" y="228" className="hb-num fill-emerald" fontSize="21">{home}</text><text x="616" y="250" className="hb-label fill-dim" fontSize="14">home to the backer</text>
      <text x="114" y="292" className="hb-label fill-faint" fontSize="13">health</text>
      <rect x="160" y="260" width="16" height="24" rx="8" className="fill-buoy-red-edge stroke-garnet-rule" transform="rotate(-9 168 272)" />
      <text x="182" y="288" className="hb-num fill-text" fontSize="15">{hfBefore.toFixed(2)}</text>
      <path d="M226 282h40m-6-5 6 5-6 5" className="stroke-dim" fill="none" />
      <rect x="276" y="256" width="16" height="24" rx="8" className="fill-buoy-green-edge stroke-emerald" />
      <text x="298" y="284" className="hb-num fill-text" fontSize="15">{hfAfter.toFixed(2)}</text>
    </svg>
  );
}
