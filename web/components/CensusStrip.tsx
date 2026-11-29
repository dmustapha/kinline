// File: web/components/CensusStrip.tsx
// The census strip shown on the landing page and /census. Server component; takes already-computed data.
import type { Census } from "@/lib/census-core";
import { explorerTx } from "@/lib/chain";
import { formatUsdc } from "@/lib/format";
import { Card, Notice, Pill, Stat } from "./ui";
import { Who } from "./Who";

export function CensusStrip({ census, stale }: { census: Census; stale: boolean }) {
  const k = census.kinline;
  const lastRescue = census.rescues.at(-1);
  return (
    <Card>
      <p className="font-serif text-xl leading-snug text-text">{census.headline}</p>
      <div className="mt-5 grid grid-cols-2 gap-5 sm:grid-cols-4">
        <Stat label="Kinline addresses" value={k.participants.length} hint="used the vault" />
        <Stat label="External" value={k.externalCount} hint={k.externalCount === 0 ? "none yet, shown as computed" : "not ours"} />
        <Stat label="Live loans (market)" value={census.market.liveDebtNow} hint="all of QIELend" />
        <Stat label="Borrowed ever (market)" value={census.market.everBorrowed} hint="all of QIELend" />
      </div>
      <div className="mt-4 flex flex-wrap gap-2">
        {census.state.map((s) => <Pill key={s} tone={s.startsWith("EXTERNAL") ? "warn" : "neutral"}>{s}</Pill>)}
      </div>
      {stale ? <div className="mt-4"><Notice tone="warn">The explorer did not answer, so this is the last good snapshot at block {census.block}.</Notice></div> : null}
      <div className="mt-4 text-sm text-dim">
        {lastRescue ? (
          <p>
            Latest rescue: <Who address={lastRescue.caller} /> repaid {formatUsdc(BigInt(lastRescue.repaid))} QUSDC for <Who address={lastRescue.borrower} />{" "}
            (<a href={explorerTx(lastRescue.tx)} target="_blank" rel="noreferrer">transaction</a>).
          </p>
        ) : (
          <p>No rescue has happened yet. The first one will appear here with its transaction. Counted at block {census.block}.</p>
        )}
      </div>
    </Card>
  );
}
