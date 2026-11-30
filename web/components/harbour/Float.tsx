// File: web/components/harbour/Float.tsx
// One loan as a buoy. Height = health (yFor), colour and tilt = zone. Geometry verbatim from proposals-v2/concept-1.
"use client";

import { useId } from "react";
import { TILT, yFor, zoneFor } from "./geometry";
import type { FloatProps, Zone } from "./types";

const BODY = {
  board: { x: -15, y: -23, w: 30, h: 46, band: [-5, 8], ring: [-30, 4.6], value: 20, gap: 28 },
  loan: { x: -24, y: -36, w: 48, h: 72, band: [-7, 12], ring: [-46, 7], value: 40, gap: 44 },
  mini: { x: -8, y: -12, w: 16, h: 24, band: [-3, 5], ring: [0, 0], value: 15, gap: 14 },
} as const;

const PAINT: Record<Zone, { edge: string; mid: string; stroke: string }> = {
  underwater: { edge: "hb-stop-red-edge", mid: "hb-stop-red", stroke: "stroke-garnet" },
  "under-line": { edge: "hb-stop-red-edge", mid: "hb-stop-red", stroke: "stroke-garnet" },
  near: { edge: "hb-stop-amber-edge", mid: "hb-stop-amber", stroke: "stroke-sodium" },
  safe: { edge: "hb-stop-green-edge", mid: "hb-stop-green", stroke: "stroke-emerald" },
  "far-above": { edge: "hb-stop-green-edge", mid: "hb-stop-green", stroke: "stroke-emerald" },
  unread: { edge: "hb-stop-pile-edge", mid: "hb-stop-pile", stroke: "stroke-line-strong" },
};

export function Float({ hf, x, scale, size = "board", address, showValue = true, settle = false }: FloatProps) {
  const id = useId().replace(/:/g, "");
  const zone = zoneFor(hf);
  const b = BODY[size];
  const p = PAINT[zone];
  const y = hf === null ? scale.waterY - 0.25 * scale.unit : yFor(hf, scale);
  const under = zone === "under-line" || zone === "underwater";
  return (
    <g>
      <defs>
        <linearGradient id={`b${id}`} x1="0" x2="1">
          <stop offset="0" className={p.edge} /><stop offset=".5" className={p.mid} /><stop offset="1" className={p.edge} />
        </linearGradient>
      </defs>
      <g transform={`translate(${x} ${y})`}>
        <g className={settle ? "float-live" : undefined}>
          <g transform={`rotate(${TILT[zone]})`}>
            <rect x={b.x} y={b.y} width={b.w} height={b.h} rx={b.w / 2} fill={zone === "unread" ? "none" : `url(#b${id})`}
              className={p.stroke} strokeWidth={under ? 1.8 : 1.3} strokeDasharray={zone === "unread" ? "3 4" : undefined} />
            {zone !== "unread" ? <rect x={b.x} y={b.band[0]} width={b.w} height={b.band[1]} className="fill-text" opacity={under ? 0.8 : 0.65} /> : null}
            {size === "loan" ? <path d="M-14 -26 q14 -8 28 0" className="stroke-text" strokeOpacity=".35" strokeWidth="3" fill="none" strokeLinecap="round" /> : null}
            {b.ring[1] > 0 && zone !== "far-above" ? (
              <circle cy={b.ring[0]} r={b.ring[1]} fill="none" className={p.stroke} strokeWidth={under ? 1.8 : 1.4} strokeDasharray={zone === "underwater" ? "2 2" : undefined} />
            ) : null}
          </g>
        </g>
      </g>
      {showValue && hf !== null ? (
        <text x={x + b.gap} y={y - 4} className="hb-num fill-text" fontSize={b.value}>{hf >= 100 ? hf.toFixed(1) : hf.toFixed(2)}</text>
      ) : null}
      {showValue && address ? (
        <text x={x + b.gap} y={y + (size === "loan" ? 20 : 15)} className={`hb-num ${under ? "fill-dim" : "fill-faint"}`} fontSize="12.5">{`${address.slice(0, 6)}...${address.slice(-4)}`}</text>
      ) : null}
    </g>
  );
}
