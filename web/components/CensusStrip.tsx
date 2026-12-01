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
  const words = STAMP_WORDS[code] ?? (external ? `Outside addresses: ${code.replace(/\D+/g, "") || "0"}` : code);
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
    <section className={variant === "full" ? "ground-seal rounded-xl border border-line p-5 sm:p-8" : "plate p-5 sm:p-7"}>
      <p className="max-w-2xl text-lg leading-snug text-text sm:text-xl">{census.headline}</p>
      <div className="mt-6 grid gap-x-10 sm:grid-cols-12">
        <div className="min-w-0 sm:col-span-12">
          <p className="text-xs text-faint">Kinline</p>
          <Stat label="Kinline addresses" value={k.participants.length} hint="in the vault's records" />
          <Stat label="External" value={k.externalCount} hint={k.externalCount === 0 ? "none yet, shown as computed" : `not ours; ${k.externalActed ?? 0} acted, ${k.externalRescued ?? 0} only rescued`} />
          <p className="mt-5 text-xs text-faint">The market (all of QIELend, not Kinline users)</p>
          <Stat label="Live loans (market)" value={census.market.liveDebtNow} hint="all of QIELend" />
          <Stat label="Borrowed ever (market)" value={census.market.everBorrowed} hint="all of QIELend" />
        </div>
        {variant === "full" ? (
          <div className="mt-5 flex min-w-0 flex-wrap gap-2 sm:col-span-12">
            {census.state.map((s) => <StateStamp key={s} code={s} />)}
          </div>
        ) : null}
      </div>
      {variant === "landing" ? (
        <div className="mt-4 flex items-baseline gap-3 border-y border-emerald/40 py-3">
          <span className="text-base text-text">First outside user</span>
          <span aria-hidden="true" className="leader" />
          <span className="text-sm italic text-faint">{(k.externalActed ?? 0) > 0 ? "listed on the evidence page" : "not yet, written here when it happens"}</span>
        </div>
      ) : null}
      {stale ? <div className="mt-5"><Notice tone="warn">The explorer did not answer, so this is the last good snapshot at block {census.block}.</Notice></div> : null}
      <div className="mt-6 border-t border-line pt-4 text-sm text-dim">
        {lastRescue ? (
          <p>
            Latest rescue: <Who address={lastRescue.caller} /> repaid <span className="figure text-text">{formatUsdc(BigInt(lastRescue.repaid))}</span> QUSDC for <Who address={lastRescue.borrower} />, both our own wallets{" "}
            (<a href={explorerTx(lastRescue.tx)} target="_blank" rel="noreferrer" className="inline-flex min-h-11 items-center">transaction</a>).
          </p>
        ) : (
          <p>No rescue has happened yet. The first one will appear here with its transaction. Counted at block {census.block}.</p>
        )}
      </div>
    </section>
  );
}
