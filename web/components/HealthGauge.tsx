// File: web/components/HealthGauge.tsx
// The Ledger Line as a live instrument: the loan's health is the nib on a ledger rail, the rescue line is the single garnet
// rule, the target is the emerald double rule, and when a rescue is allowed a dashed lift shows where the pledge would
// carry the loan. Accessible meter. It states POSITION only (F-7): whether a press is possible comes from the dry run,
// never from this number. The number is Kinline's own reading (qWQIE collateral against QUSDC debt on the lower of feed
// and pool, stored balances), not QIELend's own liquidity check (C-6, F-34).
import type { CSSProperties } from "react";
import { TARGET_HF, TRIGGER_HF } from "@/lib/config";

// The rail reads 0.75 to 2.25 so the band that matters (1.0 to 1.5) gets a third of the width instead of an eighth.
const MIN = 0.75;
const MAX = 2.25;

function pct(hf: number): number {
  return Math.min(100, Math.max(0, ((hf - MIN) / (MAX - MIN)) * 100));
}

export const GAUGE_NOTE = "This is the vault's own reading on its guarded price (the lower of feed and pool), not QIELend's own liquidity check.";

/** The position sentence for a health value. Never says who may press or whether a rescue is allowed. */
export function gaugeWords(hf: number, trigger: number = TRIGGER_HF): string {
  if (hf < 1) return "Under 1.0 on the guarded price";
  return hf < trigger ? `Under the ${trigger} rescue line` : `Above the ${trigger} rescue line`;
}

type Zone = "under-one" | "under" | "band" | "settled";
function zoneOf(hf: number, trigger: number, target: number): Zone {
  if (hf < 1) return "under-one";
  if (hf < trigger) return "under";
  return hf < target ? "band" : "settled";
}
const NIB: Record<Zone, string> = { "under-one": "bg-garnet", under: "bg-garnet", band: "bg-amber", settled: "bg-emerald" };
const INK: Record<Zone, string> = { "under-one": "bg-garnet", under: "bg-amber", band: "bg-amber", settled: "bg-amber" };

export function HealthGauge({ hf, trigger = TRIGGER_HF, target = TARGET_HF, lift = false }: { hf: number; trigger?: number; target?: number; lift?: boolean }) {
  const zone = zoneOf(hf, trigger, target);
  const vars = {
    "--hf": `${pct(hf)}%`,
    "--trig": `${pct(trigger)}%`,
    "--targ": `${pct(target)}%`,
    "--band": `${pct(target) - pct(trigger)}%`,
    "--lift": `${Math.max(0, pct(target) - pct(hf))}%`,
  } as CSSProperties;
  const showLift = lift && hf < target;
  return (
    <div style={vars}>
      <div role="meter" aria-valuemin={MIN} aria-valuemax={MAX} aria-valuenow={Number(hf.toFixed(2))} aria-label={`Loan health ${hf.toFixed(2)}`} className="relative h-16 w-full">
        <div aria-hidden="true" className="absolute inset-x-0 top-1/2 h-px bg-line-strong" />
        <div aria-hidden="true" className="absolute bottom-3 left-(--trig) top-3 w-(--band) bg-amber/10" />
        <div aria-hidden="true" className="absolute bottom-1 left-(--trig) top-1 w-0 border-l border-garnet" />
        <div aria-hidden="true" className="absolute bottom-1 left-(--targ) top-1 w-1 -translate-x-1/2 border-x border-emerald" />
        <div aria-hidden="true" className={`absolute left-0 top-1/2 h-0.5 w-(--hf) -translate-y-1/2 rail-move ${INK[zone]}`} />
        {showLift ? (
          <>
            <div aria-hidden="true" className="absolute left-(--hf) top-1/2 w-(--lift) border-t border-dashed border-amber" />
            <div aria-hidden="true" className="absolute left-(--targ) top-1/2 size-3 -translate-1/2 rounded-full border border-amber bg-ink" />
          </>
        ) : null}
        <div aria-hidden="true" className="absolute left-(--hf) top-1/2 -translate-1/2 rail-move">
          {zone === "under" || zone === "under-one" ? <span className="nib-ring absolute inset-0 rounded-full border border-garnet" /> : null}
          <span className={`relative block size-4 rounded-full ring-4 ring-ink ${NIB[zone]}`} />
        </div>
      </div>
      {/* Phones: a legend under the bar, so the two labels never collide (F-21). Wider screens: labels under each line. */}
      <ul className="mt-1 flex flex-wrap gap-x-5 text-xs text-dim md:hidden">
        <li className="flex items-center gap-1.5"><span aria-hidden="true" className="inline-block h-3 w-0 border-l border-garnet" />{trigger} rescue line</li>
        <li className="flex items-center gap-1.5"><span aria-hidden="true" className="inline-block h-3 w-1 border-x border-emerald" />{target} target</li>
      </ul>
      <div className="relative mt-1 hidden h-5 text-xs md:block">
        <span className="absolute left-(--trig) -translate-x-full whitespace-nowrap pr-2 text-garnet">{trigger} rescue line</span>
        <span className="absolute left-(--targ) whitespace-nowrap pl-2 text-emerald">{target} target</span>
      </div>
      <p className="mt-3 text-lg text-dim"><span className="figure text-4xl text-text">{hf.toFixed(2)}</span>. {gaugeWords(hf, trigger)}.</p>
      {showLift ? <p className="mt-1 text-sm text-amber">The dashed line is where a rescue would lift it.</p> : null}
      <p className="mt-1 text-xs text-faint">{GAUGE_NOTE}</p>
    </div>
  );
}
