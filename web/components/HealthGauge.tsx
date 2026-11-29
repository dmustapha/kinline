// File: web/components/HealthGauge.tsx
// Health gauge on the vault's guarded price, with the rescue trigger and target drawn as lines. Accessible meter.
// It states POSITION only (F-7): whether a press is possible comes from the dry run, never from this number.
// The number is Kinline's own reading (qWQIE collateral against QUSDC debt on the lower of feed and pool, stored
// balances), not QIELend's own liquidity check (C-6, F-34).
import { TARGET_HF, TRIGGER_HF } from "@/lib/config";

const MAX = 2;

function pct(hf: number): number {
  return Math.min(100, Math.max(0, (hf / MAX) * 100));
}

export const GAUGE_NOTE = "This is the vault's own reading on its guarded price (the lower of feed and pool), not QIELend's own liquidity check.";

/** The position sentence for a health value. Never says who may press or whether a rescue is allowed. */
export function gaugeWords(hf: number, trigger: number = TRIGGER_HF): string {
  if (hf < 1) return "Under 1.0 on the guarded price";
  return hf < trigger ? `Under the ${trigger} rescue line` : `Above the ${trigger} rescue line`;
}

export function HealthGauge({ hf, trigger = TRIGGER_HF, target = TARGET_HF }: { hf: number; trigger?: number; target?: number }) {
  const tone = hf < 1 ? "bg-garnet" : hf < trigger ? "bg-amber" : "bg-emerald";
  return (
    <div>
      <div role="meter" aria-valuemin={0} aria-valuemax={MAX} aria-valuenow={Number(hf.toFixed(2))} aria-label={`Loan health ${hf.toFixed(2)}`} className="relative h-4 w-full overflow-hidden rounded-full bg-raised">
        <div className={`h-full ${tone}`} style={{ width: `${pct(hf)}%` }} />
        <div className="absolute inset-y-0 w-0.5 bg-text/70" style={{ left: `${pct(trigger)}%` }} />
        <div className="absolute inset-y-0 w-0.5 bg-sapphire" style={{ left: `${pct(target)}%` }} />
      </div>
      {/* Phones: a legend under the bar, so the two labels never collide (F-21). Wider screens: labels under each line. */}
      <ul className="mt-1 flex flex-wrap gap-x-4 text-[11px] text-dim md:hidden">
        <li className="flex items-center gap-1"><span aria-hidden="true" className="inline-block h-3 w-0.5 bg-text/70" />{trigger} rescue line</li>
        <li className="flex items-center gap-1"><span aria-hidden="true" className="inline-block h-3 w-0.5 bg-sapphire" />{target} target</li>
      </ul>
      <div className="relative mt-1 hidden h-4 text-[11px] text-dim md:block">
        <span className="absolute -translate-x-1/2 whitespace-nowrap" style={{ left: `${pct(trigger)}%` }}>{trigger} rescue line</span>
        <span className="absolute -translate-x-1/2 whitespace-nowrap" style={{ left: `${Math.min(92, pct(target))}%` }}>{target} target</span>
      </div>
      <p className="mt-2 text-sm text-dim"><span className="font-semibold text-text">{hf.toFixed(2)}</span>. {gaugeWords(hf, trigger)}.</p>
      <p className="mt-1 text-xs text-dim">{GAUGE_NOTE}</p>
    </div>
  );
}
