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

/** The census seal: the external count blind-embossed into a ring, the machine state under it. Landing only. */
export function CensusSeal({ external, state }: { external: number; state: string[] }) {
  const code = state.find((s) => s.startsWith("EXTERNAL")) ?? `EXTERNAL_COUNT ${external}`;
  return (
    <figure className="seal mx-auto flex size-64 flex-col items-center justify-center rounded-full text-center sm:size-72" aria-label={`External users counted: ${external}`}>
      <span className="text-sm text-dim">Outside users</span>
      <span className="figure mt-1 text-7xl text-amber-bright">{external}</span>
      <span className="mt-2 font-mono text-xs text-faint">{code}</span>
      <span className="mt-1 max-w-40 text-xs text-faint">Zero stays zero until someone outside uses it.</span>
    </figure>
  );
}

export function CensusStrip({ census, stale, variant = "full" }: { census: Census; stale: boolean; variant?: "full" | "landing" }) {
  const k = census.kinline;
  const lastRescue = census.rescues.at(-1);
  return (
    <section className={variant === "full" ? "ground-seal rounded-xl border border-line p-5 sm:p-8" : "sheet p-5 sm:p-7"}>
      <p className="max-w-2xl text-lg leading-snug text-text sm:text-xl">{census.headline}</p>
      <div className="mt-6 grid gap-x-10 sm:grid-cols-12">
        <div className={variant === "full" ? "min-w-0 sm:col-span-7" : "min-w-0 sm:col-span-12"}>
          <p className="text-xs text-faint">Kinline</p>
          <Stat label="Kinline addresses" value={k.participants.length} hint="used the vault" />
          <Stat label="External" value={k.externalCount} hint={k.externalCount === 0 ? "none yet, shown as computed" : "not ours"} />
          <p className="mt-5 text-xs text-faint">The market (all of QIELend, not Kinline users)</p>
          <Stat label="Live loans (market)" value={census.market.liveDebtNow} hint="all of QIELend" />
          <Stat label="Borrowed ever (market)" value={census.market.everBorrowed} hint="all of QIELend" />
        </div>
        {variant === "full" ? (
          <div className="mt-6 flex min-w-0 flex-wrap content-center gap-2 sm:col-span-5 sm:mt-0 sm:flex-col sm:items-center sm:justify-center">
            {census.state.map((s) => <StateStamp key={s} code={s} />)}
          </div>
        ) : null}
      </div>
      {stale ? <div className="mt-5"><Notice tone="warn">The explorer did not answer, so this is the last good snapshot at block {census.block}.</Notice></div> : null}
      <div className="mt-6 border-t border-line pt-4 text-sm text-dim">
        {lastRescue ? (
          <p>
            Latest rescue: <Who address={lastRescue.caller} /> repaid <span className="font-mono text-text">{formatUsdc(BigInt(lastRescue.repaid))}</span> QUSDC for <Who address={lastRescue.borrower} />, both our own wallets{" "}
            (<a href={explorerTx(lastRescue.tx)} target="_blank" rel="noreferrer" className="inline-flex min-h-11 items-center">transaction</a>).
          </p>
        ) : (
          <p>No rescue has happened yet. The first one will appear here with its transaction. Counted at block {census.block}.</p>
        )}
      </div>
    </section>
  );
}
