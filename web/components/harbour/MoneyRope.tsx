// File: web/components/harbour/MoneyRope.tsx
// Where one pledge went: a twisted rope that splits into repaid (to the loan), tip (to the presser) and home (to the
// backer). Strand widths are proportional to the real amounts (strandWidths). Geometry from concept-1-landing.html band 2.
// Motion: the rescue haul plays once, the first time 40 percent of it is on screen: the body rope draws, the float rises
// from before to after, the strands split, the figures stamp. Without JS or with reduced motion it renders settled.
// Remount it (change its key) to replay.
"use client";

import { useEffect, useId, useRef, useState, type RefObject } from "react";
import { hfText, strandWidths, zoneFor } from "./geometry";
import type { MoneyRopeProps, Zone } from "./types";
import css from "./harbour.module.css";

const MINI: Record<Zone, { fill: string; stroke: string; tilt: number }> = {
  underwater: { fill: "fill-buoy-red", stroke: "stroke-garnet", tilt: -18 },
  "under-line": { fill: "fill-buoy-red", stroke: "stroke-garnet", tilt: -9 },
  near: { fill: "fill-buoy-amber", stroke: "stroke-sodium", tilt: 0 },
  safe: { fill: "fill-buoy-green", stroke: "stroke-emerald", tilt: 0 },
  "far-above": { fill: "fill-buoy-green", stroke: "stroke-emerald", tilt: 0 },
  unread: { fill: "fill-none", stroke: "stroke-line-strong", tilt: 0 },
};

function MiniFloat({ x, y, hf }: { x: number; y: number; hf: number }) {
  const m = MINI[zoneFor(hf)];
  return (
    <g transform={`translate(${x} ${y}) rotate(${m.tilt})`}>
      <rect x="-8" y="-12" width="16" height="24" rx="8" className={`${m.fill} ${m.stroke}`} strokeWidth="1.4" />
      <rect x="-8" y="-3" width="16" height="5" className="fill-text" opacity=".7" />
    </g>
  );
}

/** Plays once when 40 percent visible; returns the class to put on the svg. */
function useHaul(): [RefObject<SVGSVGElement | null>, string] {
  const ref = useRef<SVGSVGElement | null>(null);
  const [phase, setPhase] = useState<"settled" | "armed" | "play">("settled");
  useEffect(() => {
    const el = ref.current;
    const still = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    if (!el || still || typeof IntersectionObserver === "undefined") return;
    setPhase("armed");
    const io = new IntersectionObserver((seen) => {
      if (seen.some((e) => e.isIntersecting)) { setPhase("play"); io.disconnect(); }
    }, { threshold: 0.4 });
    io.observe(el);
    return () => io.disconnect();
  }, []);
  return [ref, phase === "settled" ? "" : phase === "armed" ? `${css.armed}` : `${css.armed} ${css.play}`];
}

export function MoneyRope({ pledge, repaid, tip, home, hfBefore, hfAfter, label }: MoneyRopeProps) {
  const id = useId().replace(/:/g, "");
  const w = strandWidths({ pledge, repaid, tip, home });
  const [ref, haul] = useHaul();
  return (
    <svg ref={ref} viewBox="0 0 800 300" role="img" aria-label={label} className={`block h-auto w-full ${haul}`}>
      <defs>
        <pattern id={`t${id}`} width="10" height="24" patternUnits="userSpaceOnUse" patternTransform="rotate(28)"><rect width="10" height="24" className="fill-rope" /><rect width="4" height="24" className="fill-rope-twist" /></pattern>
        <pattern id={`e${id}`} width="9" height="20" patternUnits="userSpaceOnUse" patternTransform="rotate(28)"><rect width="9" height="20" className="fill-strand-home" /><rect width="3.5" height="20" className="fill-strand-home-shade" /></pattern>
      </defs>
      <text x="6" y="118" className="hb-label fill-dim" fontSize="14">The pledge</text>
      <text x="6" y="196" className="hb-num fill-text" fontSize="24">{pledge}</text>
      <path className={css.h1} pathLength={1} d="M17 150H300" stroke={`url(#t${id})`} strokeWidth="22" strokeLinecap="round" fill="none" />
      <path className={css.h2} pathLength={1} d="M300 144 C380 144 400 70 480 70 H600" stroke={`url(#t${id})`} strokeWidth={w.repaid} fill="none" strokeLinecap="round" />
      <path className={`${css.h2} stroke-sodium`} pathLength={1} d="M300 150 C380 150 420 150 600 150" fill="none" strokeWidth={w.tip} />
      <path className={css.h3} pathLength={1} d="M300 156 C380 156 400 230 480 230 H600" stroke={`url(#e${id})`} strokeWidth={w.home} fill="none" strokeLinecap="round" />
      <g className={css.h5}>
        <text x="616" y="66" className="hb-num fill-text" fontSize="21">{repaid}</text><text x="616" y="88" className="hb-label fill-dim" fontSize="14">repaid into the loan</text>
        <text x="616" y="148" className="hb-num fill-sodium" fontSize="21">{tip}</text><text x="616" y="170" className="hb-label fill-dim" fontSize="14">tip to whoever pressed</text>
        <text x="616" y="228" className="hb-num fill-emerald" fontSize="21">{home}</text><text x="616" y="250" className="hb-label fill-dim" fontSize="14">home to the backer</text>
      </g>
      <text x="114" y="276" className="hb-label fill-faint" fontSize="13">health</text>
      <MiniFloat x={168} y={272} hf={hfBefore} />
      <text x="184" y="277" className="hb-num fill-text" fontSize="15">{hfText(hfBefore)}</text>
      <path d="M226 272h40m-6-5 6 5-6 5" className="stroke-dim" fill="none" />
      <g className={css.h4}>
        <MiniFloat x={284} y={268} hf={hfAfter} />
        <text x="300" y="273" className="hb-num fill-text" fontSize="15">{hfText(hfAfter)}</text>
      </g>
    </svg>
  );
}
