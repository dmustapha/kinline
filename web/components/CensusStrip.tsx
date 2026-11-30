// File: web/components/CensusStrip.tsx
// The census as a count sheet (landing and /census). Server component; takes already-computed data. Kinline's own counts
// come first as ledger lines; the external count sits on the census seal; market counts are set apart as "the market".
import type { Census } from "@/lib/census-core";
import { explorerTx } from "@/lib/chain";
import { formatUsdc } from "@/lib/format";
import { Notice, Stat } from "./ui";
import { Who } from "./Who";

const STAMP_WORDS: Record<string, string> = {
  MARKET_COUNTS_ARE_NOT_KINLINE_USERS: "Market counts are not our users",
  TEAM_LABELLED: "Our own wallets are labelled",
};

/** A recorded state as a stamp: plain words first, the machine code under it for anyone recomputing. */
function StateStamp({ code }: { code: string }) {
  const external = code.startsWith("EXTERNAL");
  const words = STAMP_WORDS[code] ?? (external ? `External users: ${code.replace(/\D+/g, "") || "0"}` : code);
  return (
    <span className={`stamp max-w-full flex-col items-start gap-0 py-1 ${external ? "text-amber" : "text-dim"}`}>
      <span>{words}</span>
      <span className="break-all font-mono text-xs opacity-75">{code}</span>
    </span>
  );
}

export function CensusStrip({ census, stale, variant = "full" }: { census: Census; stale: boolean; variant?: "full" | "landing" }) {
  const k = census.kinline;
  const lastRescue = census.rescues.at(-1);
  return (
    <section className="ground-seal rounded-xl border border-line p-5 sm:p-8">
      <p className="max-w-2xl text-lg leading-snug text-text sm:text-xl">{census.headline}</p>
      <div className="mt-6 grid gap-x-10 sm:grid-cols-12">
        <div className="min-w-0 sm:col-span-7">
          <p className="text-xs text-faint">Kinline</p>
          <Stat label="Kinline addresses" value={k.participants.length} hint="used the vault" />
          <Stat label="External" value={k.externalCount} hint={k.externalCount === 0 ? "none yet, shown as computed" : "not ours"} />
          <p className="mt-5 text-xs text-faint">The market (all of QIELend, not Kinline users)</p>
          <Stat label="Live loans (market)" value={census.market.liveDebtNow} hint="all of QIELend" />
          <Stat label="Borrowed ever (market)" value={census.market.everBorrowed} hint="all of QIELend" />
        </div>
        <div className="mt-6 flex min-w-0 flex-wrap content-center gap-2 sm:col-span-5 sm:mt-0 sm:flex-col sm:items-center sm:justify-center">
          {variant === "full" ? census.state.map((s) => <StateStamp key={s} code={s} />) : (
            <p className="max-w-56 text-center text-sm text-dim">Our own wallets are labelled TEAM and never counted as users. <a href="/census">The full census</a></p>
          )}
        </div>
      </div>
      {stale ? <div className="mt-5"><Notice tone="warn">The explorer did not answer, so this is the last good snapshot at block {census.block}.</Notice></div> : null}
      <div className="mt-6 border-t border-line pt-4 text-sm text-dim">
        {lastRescue ? (
          <p>
            Latest rescue: <Who address={lastRescue.caller} /> repaid <span className="font-mono text-text">{formatUsdc(BigInt(lastRescue.repaid))}</span> QUSDC for <Who address={lastRescue.borrower} />, both our own wallets{" "}
            (<a href={explorerTx(lastRescue.tx)} target="_blank" rel="noreferrer">transaction</a>).
          </p>
        ) : (
          <p>No rescue has happened yet. The first one will appear here with its transaction. Counted at block {census.block}.</p>
        )}
      </div>
    </section>
  );
}
