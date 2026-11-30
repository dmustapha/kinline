// File: web/components/CensusStrip.tsx
// The census as a count sheet (landing and /census). Server component; takes already-computed data. Kinline's own counts
// come first as ledger lines; the external count sits on the census seal; market counts are set apart as "the market".
import type { Census } from "@/lib/census-core";
import { explorerTx } from "@/lib/chain";
import { formatUsdc } from "@/lib/format";
import { Notice, Pill, Stat } from "./ui";
import { Who } from "./Who";

export function CensusStrip({ census, stale }: { census: Census; stale: boolean }) {
  const k = census.kinline;
  const lastRescue = census.rescues.at(-1);
  return (
    <section className="ground-seal rounded-xl border border-line p-5 sm:p-8">
      <p className="max-w-2xl text-lg leading-snug text-text sm:text-xl">{census.headline}</p>
      <div className="mt-6 grid gap-x-10 sm:grid-cols-12">
        <div className="sm:col-span-8">
          <p className="text-xs text-faint">Kinline</p>
          <Stat label="Kinline addresses" value={k.participants.length} hint="used the vault" />
          <Stat label="External" value={k.externalCount} hint={k.externalCount === 0 ? "none yet, shown as computed" : "not ours"} />
          <p className="mt-5 text-xs text-faint">The market (all of QIELend, not Kinline users)</p>
          <Stat label="Live loans (market)" value={census.market.liveDebtNow} hint="all of QIELend" />
          <Stat label="Borrowed ever (market)" value={census.market.everBorrowed} hint="all of QIELend" />
        </div>
        <div className="mt-6 flex flex-wrap content-start gap-2 sm:col-span-4 sm:mt-0 sm:flex-col sm:items-end sm:justify-center">
          {census.state.map((s) => <Pill key={s} tone={s.startsWith("EXTERNAL") ? "warn" : "neutral"}>{s}</Pill>)}
        </div>
      </div>
      {stale ? <div className="mt-5"><Notice tone="warn">The explorer did not answer, so this is the last good snapshot at block {census.block}.</Notice></div> : null}
      <div className="mt-6 border-t border-line pt-4 text-sm text-dim">
        {lastRescue ? (
          <p>
            Latest rescue: <Who address={lastRescue.caller} /> repaid <span className="font-mono text-text">{formatUsdc(BigInt(lastRescue.repaid))}</span> QUSDC for <Who address={lastRescue.borrower} />{" "}
            (<a href={explorerTx(lastRescue.tx)} target="_blank" rel="noreferrer">transaction</a>).
          </p>
        ) : (
          <p>No rescue has happened yet. The first one will appear here with its transaction. Counted at block {census.block}.</p>
        )}
      </div>
    </section>
  );
}
