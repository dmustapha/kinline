// File: web/app/evidence/RecomputeBand.tsx
// #recompute: each number with the one command that re-derives it, from the committed claims ledger (evidence/claims.json,
// served at /api/claims). The figure is the snapshot; the command is how a judge gets today's.
import { Wrap } from "@/components/Shell";
import { CLAIMS } from "@/lib/claims";

export function RecomputeBand() {
  return (
    <section id="recompute" aria-labelledby="recompute-h" className="ground-lamp scroll-mt-6 border-t border-line">
      <Wrap className="grid gap-12 py-24 lg:grid-cols-12 lg:gap-16 lg:py-28">
        <div className="lg:col-span-4">
          <h2 id="recompute-h" className="text-3xl font-semibold tracking-tight text-text">Recompute it yourself.</h2>
          <p className="mt-5 text-base text-dim">Each row is a claim this site makes, the value we read at block {Number(CLAIMS.block).toLocaleString("en-US")}, and the command that reads it again from QIE mainnet. Nothing on the right needs our server.</p>
          <div className="well mt-8 px-5 py-4 text-sm text-dim">
            <p>The whole ledger as JSON: <a href="/api/claims" className="inline-flex min-h-11 items-center">/api/claims</a></p>
            <p>Every row at once, from a clone: <code className="text-text">pnpm verify-claims</code></p>
          </div>
        </div>
        <ol className="lg:col-span-8">
          {CLAIMS.claims.map((c) => (
            <li key={c.id} className="grid gap-x-6 gap-y-1 border-t border-line py-4 first:border-t-0 sm:grid-cols-12">
              <span className="text-base text-text sm:col-span-4">{c.label}</span>
              <span className="font-mono text-base tabular-nums text-sodium sm:col-span-3">{c.value} <span className="text-xs text-faint">{c.unit}</span></span>
              <code className="break-all text-xs text-dim sm:col-span-5">{c.recompute}</code>
            </li>
          ))}
        </ol>
      </Wrap>
    </section>
  );
}
