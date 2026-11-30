// File: web/components/landing/RegisterBand.tsx
// Band 4, "Counted from the chain, ourselves first": text 5 columns with our wallets by name, the register plate 7
// columns with the TEAM banner directly above the counts it describes. Ledger rules under a lamp. A failed census read
// is a failure, never a zero.
import Link from "next/link";
import type { ReactNode } from "react";
import { TEAM_BANNER, Wrap } from "@/components/Shell";
import { TeamTag } from "@/components/ui";
import type { Census } from "@/lib/census-core";
import { shortAddress } from "@/lib/format";
import { teamLabel } from "@/lib/team";

function Row({ label, hint, value, children, last = false, tone = "text-text" }: { label: string; hint?: string; value: number; children?: ReactNode; last?: boolean; tone?: string }) {
  return (
    <div className={`grid grid-cols-12 items-baseline gap-4 py-3.5 ${last ? "" : "border-b border-line"}`}>
      <div className="col-span-9 text-base text-text">
        {label}
        {hint ? <small className="block text-xs text-faint">{hint}</small> : null}
        {children}
      </div>
      <span className={`num col-span-3 text-right text-xl ${tone}`}>{value}</span>
    </div>
  );
}

function Register({ census }: { census: Census }) {
  const k = census.kinline;
  const m = census.market;
  const zero = k.externalCount === 0;
  return (
    <div className="plate rounded-xl px-6 py-7 sm:px-8">
      <h3 className="text-sm font-semibold text-dim">Kinline</h3>
      <Row label="Addresses that used Kinline" value={k.participants.length} />
      <Row label="Ours, labelled TEAM" value={k.tierA} />
      <Row label="Funded by us" value={k.tierB} />
      <Row label="Everyone else" hint="outside users, exactly as computed" value={k.externalCount} tone={zero ? "text-emerald" : "text-text"}>
        <span data-testid="external-count" className="stamp mt-1.5 inline-block font-mono text-emerald">EXTERNAL_COUNT {k.externalCount}</span>
      </Row>
      <p className="pb-1 pt-4 text-sm italic text-faint">{zero ? "First outside user: not yet. Written here when it happens." : `${k.externalCount} outside ${k.externalCount === 1 ? "address has" : "addresses have"} used Kinline, listed on the evidence page.`}</p>
      <h3 className="mt-6 text-sm font-semibold text-dim">QIELend as a whole</h3>
      <Row label="Have ever borrowed" value={m.everBorrowed} />
      <Row label="Hold a loan right now" value={m.liveDebtNow} />
      <Row label="Repayments" hint={m.thirdPartyRepays > 0 ? `${m.thirdPartyRepays} paid by someone other than the borrower` : undefined} value={m.repaysTotal} />
      <Row label="Liquidations ever" value={m.liquidationsEver} last />
      <p className="mt-4 border-t border-dashed border-line-strong pt-3 text-xs text-faint">Read at block <span className="num">{census.block.toLocaleString("en-US")}</span>.</p>
    </div>
  );
}

function RegisterDown() {
  return (
    <div role="status" className="record-empty">
      <p className="text-lg text-text">The count could not be read from the chain just now.</p>
      <p className="mt-2 text-sm text-dim">This is a failed read, not a zero. The explorer did not answer. The evidence room keeps a stamped snapshot you can recompute yourself.</p>
    </div>
  );
}

export function RegisterBand({ census, stale }: { census: Census | null; stale: boolean }) {
  const ours = census ? census.kinline.participants.filter((p) => p.tier === "A") : [];
  return (
    <section aria-labelledby="count-title" className="ground-ledger py-28 lg:py-32">
      <Wrap className="relative grid gap-12 lg:grid-cols-12 lg:gap-16">
        <div className="lg:col-span-5">
          <h2 id="count-title" className="text-3xl font-semibold tracking-head text-text">Counted from the chain, ourselves first.</h2>
          <p className="mt-5 max-w-prose text-base text-dim">Every number here is read from chain logs and can be recomputed with one command. Our own wallets are listed by name and never counted as users. <strong className="font-medium text-text">Demand today is zero.</strong></p>
          <Link href="/evidence#count" className="mt-4 inline-flex min-h-11 items-center font-medium no-underline">Open the evidence room and recompute it <span aria-hidden="true" className="ml-1.5">&rarr;</span></Link>
          {ours.length > 0 ? (
            <>
              <h3 className="mt-12 text-sm font-semibold text-dim">Our wallets that used Kinline, by name</h3>
              <ul className="well mt-3 grid gap-1.5 rounded-lg px-5 py-4 text-xs text-dim">
                {ours.map((p) => <li key={p.address}>{p.label ?? teamLabel(p.address)} <span className="num text-faint">{shortAddress(p.address)}</span></li>)}
              </ul>
            </>
          ) : null}
        </div>
        <div className="lg:col-span-7">
          <div role="note" className="mb-4 flex items-start gap-3 rounded-md border border-garnet/30 bg-garnet/5 px-4 py-3.5 text-sm text-text">
            <TeamTag />
            <span>{TEAM_BANNER} The QIELend counts below are the whole market, not Kinline users.</span>
          </div>
          {census ? <Register census={census} /> : <RegisterDown />}
          {census && stale ? <p className="mt-3 text-xs text-faint">This is the last good count; the explorer is slow right now.</p> : null}
        </div>
      </Wrap>
    </section>
  );
}
