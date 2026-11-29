// File: web/components/HealthGauge.tsx
// Health gauge on the guarded price, with the rescue trigger (1.25) and target (1.5) drawn as lines. Accessible meter.
import { TARGET_HF, TRIGGER_HF } from "@/lib/config";

const MAX = 2;

function pct(hf: number): number {
  return Math.min(100, Math.max(0, (hf / MAX) * 100));
}

export function HealthGauge({ hf }: { hf: number }) {
  const tone = hf < 1 ? "bg-garnet" : hf < TRIGGER_HF ? "bg-amber" : "bg-emerald";
  const words = hf < 1 ? "QIELend would call this loan unhealthy" : hf < TRIGGER_HF ? "Under the rescue line: anyone may press Rescue" : "Healthy: a rescue is not allowed";
  return (
    <div>
      <div role="meter" aria-valuemin={0} aria-valuemax={MAX} aria-valuenow={Number(hf.toFixed(2))} aria-label={`Loan health ${hf.toFixed(2)}`} className="relative h-4 w-full overflow-hidden rounded-full bg-raised">
        <div className={`h-full ${tone}`} style={{ width: `${pct(hf)}%` }} />
        <div className="absolute inset-y-0 w-0.5 bg-text/70" style={{ left: `${pct(TRIGGER_HF)}%` }} />
        <div className="absolute inset-y-0 w-0.5 bg-sapphire" style={{ left: `${pct(TARGET_HF)}%` }} />
      </div>
      <div className="relative mt-1 h-4 text-[11px] text-dim">
        <span className="absolute -translate-x-1/2" style={{ left: `${pct(TRIGGER_HF)}%` }}>1.25 rescue line</span>
        <span className="absolute -translate-x-1/2" style={{ left: `${Math.min(92, pct(TARGET_HF))}%` }}>1.5 target</span>
      </div>
      <p className="mt-2 text-sm text-dim"><span className="font-semibold text-text">{hf.toFixed(2)}</span>. {words}.</p>
    </div>
  );
}
