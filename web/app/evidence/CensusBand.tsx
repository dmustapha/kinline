// File: web/app/evidence/CensusBand.tsx
// #census: the Register. Our own wallets are counted first and named; the external count is set as a stamp under a
// plain sentence; the market is set apart as the market. Recompute re-reads the same endpoint the page used.
import type { ReactNode } from "react";
import { Recompute } from "@/components/Recompute";
import { Wrap } from "@/components/Shell";
import { AddressLink, Notice } from "@/components/ui";
import { outsideUserLine, type Census, type Participant, type Tier } from "@/lib/census-core";
import { labelFor } from "@/lib/team";
import type { CensusRead } from "./data";

const TIERS: { tier: Tier; title: string; note: string }[] = [
  { tier: "A", title: "Ours, labelled TEAM", note: "Tier A. Our own wallets, listed by name." },
  { tier: "B", title: "Funded by us", note: "Tier B. Not ours on paper, but our money started them within two hops. Never counted as outside users." },
  { tier: "C", title: "Everyone else", note: "Tier C. Outside addresses. Only the ones that sent their own transaction count as outside users." },
];

function Row({ label, value, hint, tone = "text-text" }: { label: string; value: ReactNode; hint?: ReactNode; tone?: string }) {
  return (
    <div className="border-b border-line py-4 last:border-b-0">
      <div className="flex items-baseline gap-4">
        <span className="text-base text-text">{label}</span>
        <span aria-hidden="true" className="leader" />
        <span className={`font-mono text-xl tabular-nums ${tone}`}>{value}</span>
      </div>
      {hint ? <div className="mt-1 text-xs text-faint">{hint}</div> : null}
    </div>
  );
}

function Register({ census }: { census: Census }) {
  const k = census.kinline;
  const m = census.market;
  const used = k.participants.length;
  return (
    <div>
      <div role="note" className="sheet flex items-start gap-3 px-5 py-4 text-sm text-dim">
        <span className="tag-team mt-0.5 shrink-0">TEAM</span>
        <span>{used === k.tierA && used > 0 ? `All ${used} addresses in Kinline's records are ours.` : `${k.tierA} of the ${used} addresses in Kinline's records are ours.`} The market counts below are all of QIELend, not Kinline users.</span>
      </div>
      <div className="plate mt-4 px-7 py-6 sm:px-9">
        <p className="text-sm text-faint">Kinline</p>
        <Row label="Addresses in Kinline's records" value={used} />
        <Row label="Ours, labelled TEAM" value={k.tierA} />
        <Row label="Funded by us" value={k.tierB} />
        <Row label="Everyone else" value={k.externalCount} tone="text-emerald"
          hint={<><span>{`outside addresses, exactly as computed; ${k.externalActed ?? 0} acted, ${k.externalRescued ?? 0} only had a loan rescued`}</span><span className="stamp mt-2 flex w-fit text-emerald">{`EXTERNAL_COUNT ${k.externalCount}`}</span></>} />
        <p className="border-y border-emerald/40 py-3 text-sm italic text-faint">{outsideUserLine(k)}</p>
        <p className="mt-6 text-sm text-faint">QIELend as a whole (the market, not Kinline users)</p>
        <Row label="Have ever borrowed" value={m.everBorrowed} />
        <Row label="Hold a loan right now" value={m.liveDebtNow} />
        <Row label="Repayments" value={m.repaysTotal} hint={`${m.thirdPartyRepays} were paid by someone other than the borrower`} />
        <Row label="Liquidations ever" value={m.liquidationsEver} />
      </div>
    </div>
  );
}

function TierList({ participants }: { participants: Participant[] }) {
  return (
    <dl className="mt-8 space-y-6">
      {TIERS.map(({ tier, title, note }) => {
        const rows = participants.filter((p) => p.tier === tier);
        return (
          <div key={tier} className="border-l-2 border-line-strong pl-5">
            <dt className="flex items-baseline gap-3 text-base font-semibold text-text">{title}<span className="font-mono text-sm font-normal text-dim">{rows.length}</span></dt>
            <dd className="text-xs text-faint">{note}</dd>
            {rows.length === 0 ? <dd className="mt-1 text-sm text-dim">None yet. Zero stays zero.</dd> : rows.map((p) => (
              <dd key={p.address} className="flex flex-wrap items-center gap-x-3 text-sm text-dim">{labelFor(p.address)} <AddressLink address={p.address} /></dd>
            ))}
          </div>
        );
      })}
    </dl>
  );
}

const SOURCE_NOTE: Record<CensusRead["source"], string | null> = {
  live: null,
  stale: "The explorer did not answer, so this is the last good snapshot.",
  committed: "The explorer did not answer, so this is the committed snapshot from evidence/census.json. Recompute below once it is back.",
};

export function CensusBand({ read, origin }: { read: CensusRead; origin: string }) {
  const c = read.census;
  const note = SOURCE_NOTE[read.source];
  return (
    <section id="census" aria-labelledby="census-h" className="ground-ledger scroll-mt-6">
      <Wrap className="grid gap-12 py-24 lg:grid-cols-12 lg:gap-16 lg:py-28">
        <div className="lg:col-span-5">
          <h2 id="census-h" className="max-w-md text-3xl font-semibold tracking-tight text-text">Counted from the chain, ourselves first.</h2>
          <p className="mt-5 max-w-prose text-base text-dim">{c.headline}</p>
          <p className="mt-3 text-sm text-faint">Counted at block {c.block.toLocaleString("en-US")}. Addresses, not people. Demand today is zero.</p>
          <TierList participants={c.kinline.participants} />
          <div className="mt-10 border-t border-line pt-8"><Recompute origin={origin} /></div>
        </div>
        <div className="lg:col-span-7">
          {note ? <div className="mb-4"><Notice tone="warn">{note} Block {c.block.toLocaleString("en-US")}.</Notice></div> : null}
          <Register census={c} />
          <details className="mt-6 text-sm">
            <summary>How each number is computed</summary>
            <ul className="mt-2 list-disc space-y-1 border-l border-line pl-8 text-dim">{c.computedFrom.map((s) => <li key={s}>{s}.</li>)}</ul>
          </details>
        </div>
      </Wrap>
    </section>
  );
}
