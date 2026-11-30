// File: web/app/loans/Berth.tsx
// One row's slice of the harbour: the water, the 1.25 line, the 1.5 target and the loan's float at its real height.
// The same object as the board, at row size. No axes, no numbers on it: the row sentence carries the reading.
import { Float, yFor, type WaterScale } from "@/components/harbour";

const SCALE: WaterScale = { waterY: 54, unit: 64, breakY: 16, compressedTopY: 12, shelfY: 10 };

/** `hf` undefined = no loan open: the berth is drawn empty. */
export function Berth({ hf, tied }: { hf: number | null | undefined; tied: boolean }) {
  const line = yFor(1.25, SCALE);
  const target = yFor(1.5, SCALE);
  const fy = hf === null || hf === undefined ? SCALE.waterY - 16 : yFor(hf, SCALE);
  return (
    <svg viewBox="0 0 112 72" className="block h-18 w-28 shrink-0" aria-hidden="true">
      <rect x="0" y={target} width="112" height={line - target} className="fill-sodium" fillOpacity=".05" />
      <path d={`M0 ${target}H112`} className="stroke-emerald" strokeOpacity=".7" strokeWidth="1" />
      <path d={`M0 ${line}H112`} className="stroke-garnet-rule" strokeWidth="1.4" />
      <path d={`M0 ${SCALE.waterY} C14 ${SCALE.waterY - 3} 28 ${SCALE.waterY + 3} 42 ${SCALE.waterY} S70 ${SCALE.waterY - 3} 84 ${SCALE.waterY} S106 ${SCALE.waterY + 2} 112 ${SCALE.waterY} V72 H0Z`} className="fill-deep" fillOpacity=".75" />
      <path d={`M0 ${SCALE.waterY} C14 ${SCALE.waterY - 3} 28 ${SCALE.waterY + 3} 42 ${SCALE.waterY} S70 ${SCALE.waterY - 3} 84 ${SCALE.waterY} S106 ${SCALE.waterY + 2} 112 ${SCALE.waterY} `} fill="none" className="stroke-foam" strokeOpacity=".5" />
      {hf === undefined ? null : tied ? <path d={`M56 0V${fy - 12}`} className="stroke-rope" strokeWidth="2.5" /> : <path d={`M56 0V${fy - 12}`} className="stroke-line-strong" strokeDasharray="1.5 4" />}
      {hf === undefined ? null : <Float hf={hf} x={56} scale={SCALE} size="mini" showValue={false} />}
    </svg>
  );
}
