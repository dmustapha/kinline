// File: web/components/harbour/Float.tsx
// One loan as a buoy. Height = health (floatY), colour, tilt, ring and marks = zone. Geometry from proposals-v2/concept-1.
// Pure: the same props always draw the same buoy. The settle is a one-shot entrance that ends on this exact frame.
"use client";

import { useId, type CSSProperties } from "react";
import { BODY, TILT, floatY, hfText, valueSize, zoneFor } from "./geometry";
import type { FloatProps, Zone } from "./types";
import css from "./harbour.module.css";

const PAINT: Record<Zone, { edge: string; mid: string; stroke: string; width: number; band: number }> = {
  underwater: { edge: "hb-stop-red-edge", mid: "hb-stop-red", stroke: "stroke-garnet", width: 1.8, band: 0.8 },
  "under-line": { edge: "hb-stop-red-edge", mid: "hb-stop-red", stroke: "stroke-garnet", width: 1.8, band: 0.8 },
  near: { edge: "hb-stop-amber-edge", mid: "hb-stop-amber", stroke: "stroke-sodium", width: 1.3, band: 0.75 },
  safe: { edge: "hb-stop-green-edge", mid: "hb-stop-green", stroke: "stroke-emerald", width: 1.2, band: 0.6 },
  "far-above": { edge: "hb-stop-green-edge", mid: "hb-stop-green", stroke: "stroke-emerald", width: 1.2, band: 0.6 },
  unread: { edge: "hb-stop-pile-edge", mid: "hb-stop-pile", stroke: "stroke-line-strong", width: 1.3, band: 0 },
};

type Body = (typeof BODY)[keyof typeof BODY];

/** Marks under the float that say where it is: lamp spot, guide or clearance tick to the water, reflection. */
function Marks({ id, zone, x, y, b, hf, waterY, size }: { id: string; zone: Zone; x: number; y: number; b: Body; hf: number | null; waterY: number; size: string }) {
  const bottom = y + b.y + b.h;
  const under = zone === "under-line" || zone === "underwater";
  return (
    <g aria-hidden="true">
      {under ? (
        <>
          <defs><radialGradient id={`s${id}`}><stop offset="0" className="hb-stop-spot" /><stop offset="1" className="hb-stop-spot-end" /></radialGradient></defs>
          <circle cx={x} cy={y} r={b.spot} fill={`url(#s${id})`} />
        </>
      ) : null}
      {(zone === "safe" || zone === "near") && bottom < waterY - 6 ? (
        <path d={`M${x} ${bottom + 2}V${waterY - 2}`} className="stroke-line-strong" strokeOpacity={zone === "near" ? 0.7 : 0.45} strokeDasharray="2 4" />
      ) : null}
      {zone === "under-line" && hf !== null && size === "board" && bottom < waterY - 4 ? (
        <g>
          <path d={`M${x} ${bottom + 3}V${waterY - 2}`} className="stroke-garnet" strokeDasharray="2 3" />
          <text x={x - 26} y={waterY - 8} textAnchor="end" className="hb-num fill-garnet" fontSize="12">{(hf - 1).toFixed(2)}</text>
        </g>
      ) : null}
      {under && size !== "mini" ? (
        <g className="stroke-sodium" strokeLinecap="round" strokeWidth="2.4">
          <path d={`M${x - 12} ${waterY + 12}h24`} strokeOpacity=".4" />
          <path d={`M${x - 8} ${waterY + 30}h16`} strokeOpacity=".25" />
          <path d={`M${x - 4} ${waterY + 50}h8`} strokeOpacity=".15" />
        </g>
      ) : null}
    </g>
  );
}

/** The buoy body itself, tilted by zone. */
function Buoy({ id, zone, b, size }: { id: string; zone: Zone; b: Body; size: string }) {
  const p = PAINT[zone];
  const unread = zone === "unread";
  return (
    <g transform={`rotate(${TILT[zone]})`}>
      <rect x={b.x} y={b.y} width={b.w} height={b.h} rx={b.w / 2} fill={unread ? "none" : `url(#b${id})`}
        className={p.stroke} strokeWidth={p.width} strokeDasharray={unread ? "3 4" : undefined} />
      {!unread ? <rect x={b.x} y={b.band[0]} width={b.w} height={b.band[1]} className="fill-text" opacity={p.band} /> : null}
      {size === "loan" && !unread ? <path d="M-14 -26 q14 -8 28 0" className="stroke-text" strokeOpacity=".35" strokeWidth="3" fill="none" strokeLinecap="round" /> : null}
      {size === "board" && !unread ? <path d="M-8 -16 q8 -5 16 0" className="stroke-text" strokeOpacity=".22" strokeWidth="2" fill="none" strokeLinecap="round" /> : null}
      {zone !== "far-above" && !unread ? (
        <circle cy={b.ring[0]} r={b.ring[1]} fill="none" className={p.stroke} strokeWidth={p.width + 0.2} strokeDasharray={zone === "underwater" ? "2 2" : undefined} />
      ) : null}
    </g>
  );
}

/** Under the water the buoy dims: a luminance mask, bright above the water line, dark below it. */
function WaterMask({ id, x, waterY, b }: { id: string; x: number; waterY: number; b: Body }) {
  return (
    <mask id={`m${id}`} maskUnits="userSpaceOnUse" x={x - 80} y={waterY - 160} width="160" height="240">
      <rect x={x - 80} y={waterY - 160} width="160" height="160" className="fill-text" />
      <rect x={x - 80} y={waterY} width="160" height={b.h * 2} className="fill-line-strong" />
    </mask>
  );
}

/** The foam line crossing a sunk float. */
function Foam({ x, waterY, b }: { x: number; waterY: number; b: Body }) {
  const w = b.w * 1.7;
  return <path d={`M${x - w / 2} ${waterY} q${w / 4} -3 ${w / 2} 0 t${w / 2} 0`} fill="none" className="stroke-foam" strokeOpacity=".85" strokeWidth="1.3" aria-hidden="true" />;
}

export function Float({ hf, x, scale, size = "board", address, showValue = true, settle = false, delay = 0, trigger, target, marks = true }: FloatProps) {
  const id = useId().replace(/:/g, "");
  const zone = zoneFor(hf, trigger, target);
  const b = BODY[size];
  const p = PAINT[zone];
  const y = floatY(hf, scale, size);
  const under = zone === "under-line" || zone === "underwater";
  const showAddr = showValue && address && zone !== "far-above" && size !== "mini";
  return (
    <g className={settle ? css.settle : undefined} style={settle ? ({ "--d": `${delay}ms` } as CSSProperties) : undefined}>
      {marks ? <Marks id={id} zone={zone} x={x} y={y} b={b} hf={hf} waterY={scale.waterY} size={size} /> : null}
      <defs>
        <linearGradient id={`b${id}`} x1="0" x2="1">
          <stop offset="0" className={p.edge} /><stop offset=".5" className={p.mid} /><stop offset="1" className={p.edge} />
        </linearGradient>
      </defs>
      {zone === "underwater" ? <WaterMask id={id} x={x} waterY={scale.waterY} b={b} /> : null}
      <g mask={zone === "underwater" ? `url(#m${id})` : undefined}>
        <g transform={`translate(${x} ${y})`}><Buoy id={id} zone={zone} b={b} size={size} /></g>
      </g>
      {zone === "underwater" ? <Foam x={x} waterY={scale.waterY} b={b} /> : null}
      {showValue && hf !== null && zone !== "unread" ? (
        <text x={x + b.gap} y={y - 4} className="hb-num fill-text" fontSize={valueSize(zone, size)}>{hfText(hf)}</text>
      ) : null}
      {showAddr ? (
        <text x={x + b.gap} y={y + (size === "loan" ? 20 : 15)} className={`hb-num ${under ? "fill-dim" : "fill-faint"}`} fontSize="12.5">{`${address.slice(0, 6)}...${address.slice(-4)}`}</text>
      ) : null}
    </g>
  );
}
