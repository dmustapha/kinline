// File: web/components/HealthGauge.tsx
// The Ledger Line as a live instrument (the same object as the landing strip, drawn from real chain reads): the loan's
// health is the nib's height, the rescue line is the single garnet rule, the target is the emerald double rule, the
// backer's pledge is the amber reserve (filled to what it can still repay), tied to the loan by the cord while active, a
// dashed lift shows where a rescue would carry the loan when the vault allows one, and the last receipt is stamped beside.
// Accessible meter. It states POSITION only (F-7): whether a press is possible comes from the dry run, never from this
// number. The number is Kinline's own reading (qWQIE collateral against QUSDC debt on the lower of feed and pool, stored
// balances), not QIELend's own liquidity check (C-6, F-34).
import type { CSSProperties } from "react";
import { TARGET_HF, TRIGGER_HF } from "@/lib/config";

const MIN = 0.9;
const MAX = 2.0;
const NIB_X = 430;
/** The backer's pledge: the same hanging weighted tag as the landing strip. */
const TAG = "M574 12 H590 L604 26 V80 Q604 84 600 84 H564 Q560 84 560 80 V26 Z";

/** y in the 0 0 640 220 instrument for a health value (clamped to the drawn range, 0.9 to 2.0). */
export function gaugeY(hf: number): number {
  const h = Math.min(MAX, Math.max(MIN, hf));
  return 200 - ((h - MIN) / (MAX - MIN)) * 180;
}

export const GAUGE_NOTE = "This is the vault's own reading on its guarded price (the lower of feed and pool), not QIELend's own liquidity check.";

/** The position sentence for a health value. Never says who may press or whether a rescue is allowed. */
export function gaugeWords(hf: number, trigger: number = TRIGGER_HF): string {
  if (hf < 1) return "Under 1.0 on the guarded price";
  return hf < trigger ? `Under the ${trigger} rescue line` : `Above the ${trigger} rescue line`;
}

export interface GaugePledge { left: number; active: boolean }

type Zone = "under" | "band" | "settled";
const zoneOf = (hf: number, trigger: number, target: number): Zone => (hf < trigger ? "under" : hf < target ? "band" : "settled");
const NIB: Record<Zone, string> = { under: "fill-garnet", band: "fill-amber", settled: "fill-emerald" };
const SHACKLE: Record<Zone, string> = { under: "stroke-garnet", band: "stroke-amber-bright", settled: "stroke-emerald" };

/** The rules and labels every state shares (also the at-rest drawing when there is no loan). */
export function LedgerRules({ trigger = TRIGGER_HF, target = TARGET_HF }: { trigger?: number; target?: number }) {
  const ty = gaugeY(trigger);
  const gy = gaugeY(target);
  return (
    <g>
      <rect x="0" y={gy + 2} width="640" height={ty - gy - 2} className="fill-amber/3" />
      <line x1="0" x2="640" y1={ty} y2={ty} className="stroke-garnet-rule" strokeWidth="1.75" />
      <line x1="0" x2="640" y1={gy - 2} y2={gy - 2} className="stroke-emerald" strokeWidth="1.25" />
      <line x1="0" x2="640" y1={gy + 2} y2={gy + 2} className="stroke-emerald" strokeWidth="1.25" />
      <text x="4" y={ty - 8} className="gauge-label fill-garnet">{trigger} rescue line</text>
      <text x="4" y={gy - 9} className="gauge-label fill-emerald">{target} target</text>
    </g>
  );
}

export function HealthGauge({ hf, trigger = TRIGGER_HF, target = TARGET_HF, lift = false, pledge, receipt }: {
  hf: number; trigger?: number; target?: number; lift?: boolean; pledge?: GaugePledge | null; receipt?: string | null;
}) {
  const zone = zoneOf(hf, trigger, target);
  const y = gaugeY(hf);
  const gy = gaugeY(target);
  const showLift = lift && hf < target;
  const left = pledge ? Math.min(1, Math.max(0.06, pledge.left)) : 0;
  const nibVars = { "--ny": `${y}px` } as CSSProperties;
  const reserveVars = { "--left": String(left) } as CSSProperties;
  const stubY = Math.min(176, gy + 14);
  return (
    <div>
      <div role="meter" aria-valuemin={MIN} aria-valuemax={MAX} aria-valuenow={Number(hf.toFixed(2))} aria-label={`Loan health ${hf.toFixed(2)}`} className="relative w-full">
        <div className="gauge-frame">
        <svg aria-hidden="true" viewBox="0 0 640 220" preserveAspectRatio="xMaxYMid slice" className="absolute inset-0 size-full">
          <LedgerRules trigger={trigger} target={target} />
          <path d={TAG} className={pledge ? "fill-amber/10 stroke-amber" : "fill-none stroke-line-strong"} strokeWidth="1.5" strokeDasharray={pledge ? undefined : "4 5"} />
          {pledge ? <path d={TAG} className="gauge-reserve fill-amber" style={reserveVars} /> : null}
          <circle cx="582" cy="23" r="3.5" className={pledge ? "fill-ink stroke-amber" : "fill-ink stroke-line-strong"} strokeWidth="1.25" />
          <text x="550" y="30" textAnchor="end" className={`gauge-label ${pledge ? "fill-dim" : "fill-faint"}`}>{pledge ? "the backer\u2019s pledge" : "no pledge yet"}</text>
          {pledge?.active ? (
            <line x1="582" y1="84" x2={NIB_X} y2={y - 12} className="stroke-amber-bright" strokeWidth="2" strokeLinecap="round" />
          ) : (
            <path d={`M582 84 C600 ${(84 + y) / 2 + 40} ${NIB_X + 50} ${y + 14} ${NIB_X + 2} ${y - 12}`} className={pledge ? "fill-none stroke-amber" : "fill-none stroke-line-strong"} strokeWidth="1.5" strokeDasharray="3 5" />
          )}
          {!pledge && hf < trigger ? (
            <g>
              <path d={`M${NIB_X} ${y} C${NIB_X - 50} ${y + 10} ${NIB_X - 110} ${y + 24} ${NIB_X - 180} ${y + 46}`} className="fill-none stroke-garnet-rule" strokeWidth="1.75" strokeDasharray="3 6" opacity="0.8" />
              <text x={NIB_X - 190} y={Math.min(214, y + 30)} textAnchor="end" className="gauge-label fill-garnet">without a pledge, it sinks</text>
            </g>
          ) : null}
          <line x1="330" x2="356" y1={y} y2={y} className={hf < 1 ? "stroke-garnet-rule" : "stroke-amber"} strokeWidth="2.75" strokeLinecap="round" opacity="0.3" />
          <line x1="366" x2={NIB_X - 14} y1={y} y2={y} className={hf < 1 ? "stroke-garnet-rule" : "stroke-amber"} strokeWidth="2.75" strokeLinecap="round" />
          {showLift ? (
            <g>
              <line x1={NIB_X} x2={NIB_X} y1={y - 14} y2={gy} className="stroke-amber" strokeWidth="1.5" strokeDasharray="4 5" />
              <circle cx={NIB_X} cy={gy} r="6" className="fill-ink stroke-amber" strokeWidth="1.5" />
            </g>
          ) : null}
          <g className="gauge-nib" style={nibVars}>
            <path d={`M${NIB_X - 11} -12 V0 A11 11 0 0 0 ${NIB_X + 11} 0 V-12`} className={`fill-none ${SHACKLE[zone]}`} strokeWidth="3" strokeLinecap="round" />
            <path d={`M${NIB_X - 15} -12 H${NIB_X + 15}`} className={SHACKLE[zone]} strokeWidth="3.5" strokeLinecap="round" />
            <circle cx={NIB_X} cy="0" r="3.5" className={NIB[zone]} />
          </g>
          {hf > MAX ? <text x={NIB_X + 22} y={y + 6} className="gauge-label fill-emerald">above {MAX.toFixed(1)}</text> : null}
          {receipt ? (
            <g className="max-md:hidden">
              <rect x="470" y={stubY} width="128" height="26" rx="2" className="fill-panel stroke-emerald" strokeWidth="1.25" />
              <path d={`M479 ${stubY + 3} V${stubY + 23}`} className="stroke-emerald" strokeWidth="1" strokeDasharray="2 3" />
              <text x="486" y={stubY + 17} className="gauge-mono fill-emerald">{receipt}</text>
            </g>
          ) : null}
        </svg>
        </div>
      </div>
      {/* Phones: a legend under the drawing, so the two labels never collide (F-21). Wider screens: labels sit on each rule. */}
      <ul className="mt-2 flex flex-wrap gap-x-5 text-xs text-dim md:hidden">
        <li className="flex items-center gap-1.5"><span aria-hidden="true" className="inline-block h-0 w-4 border-t border-garnet" />{trigger} rescue line</li>
        <li className="flex items-center gap-1.5"><span aria-hidden="true" className="inline-block h-1 w-4 border-y border-emerald" />{target} target</li>
      </ul>
      <p className="mt-3 text-lg text-dim"><span className="figure text-5xl text-text">{hf.toFixed(2)}</span><span className="ml-3">{gaugeWords(hf, trigger)}.</span></p>
      {receipt ? <p className="mt-2 text-sm text-emerald md:hidden">Last rescue: {receipt}</p> : null}
      {showLift ? <p className="mt-1 text-sm text-amber">The dashed line is where a rescue would lift it.</p> : null}
      <details className="mt-1 text-sm"><summary>How this number is read</summary><p className="border-l border-line pl-4 text-dim">{GAUGE_NOTE}</p></details>
    </div>
  );
}
