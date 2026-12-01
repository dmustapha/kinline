// File: web/app/census/page.tsx
import { CensusStrip } from "@/components/CensusStrip";
import { Recompute } from "@/components/Recompute";
import { Card, Notice, PageHead, Pill, SheetTitle } from "@/components/ui";
import { AddressLink, TxLink } from "@/components/ui";
import { Who } from "@/components/Who";
import { getCensus } from "@/lib/census";
import { formatUsdc } from "@/lib/format";
import type { Participant, Tier } from "@/lib/census-core";
import { TEAM_WALLETS } from "@/lib/team";
import { headers } from "next/headers";

export const dynamic = "force-dynamic";
export const metadata = { title: "Census - Kinline" };

const TIERS: { tier: Tier; title: string; note: string }[] = [
  { tier: "A", title: "Tier A: TEAM wallets", note: "Ours, listed and labelled." },
  { tier: "B", title: "Tier B: funded by TEAM within two hops", note: "Not ours on paper, but our money started them. Never counted as external." },
  { tier: "C", title: "Tier C: external", note: "Everyone else in Kinline's records. Only the ones that sent their own transaction count as outside users; a backed or rescued borrower did nothing." },
];

function TierList({ participants }: { participants: Participant[] }) {
  return (
    <div className="divide-y divide-line">
      {TIERS.map(({ tier, title, note }) => {
        const rows = participants.filter((p) => p.tier === tier);
        return (
          <div key={tier} className="py-4 first:pt-0">
            <p className="flex flex-wrap items-center gap-2 text-base font-medium text-text">{title} <Pill tone={tier === "C" ? "info" : "warn"}>{rows.length}</Pill></p>
            <p className="text-xs text-faint">{note}</p>
            {rows.length === 0 ? <p className="mt-1 text-sm text-dim">None yet. Zero stays zero.</p> : (
              <ul className="mt-1 space-y-1 text-sm">{rows.map((p) => <li key={p.address}><AddressLink address={p.address} /> {p.label ? <Pill tone="warn">{p.label}</Pill> : null}</li>)}</ul>
            )}
          </div>
        );
      })}
    </div>
  );
}

export default async function CensusPage() {
  const h = await headers();
  const origin = `${h.get("x-forwarded-proto") ?? "https"}://${h.get("host") ?? "localhost"}`;
  let result: Awaited<ReturnType<typeof getCensus>> | null = null;
  try { result = await getCensus(); } catch { result = null; }
  return (
    <div className="mx-auto max-w-read space-y-8">
      <PageHead title="Census" lede="Every number here is computed from chain logs, never typed in. Tier A wallets are ours and labelled. Tier B wallets were funded by us within two hops. Tier C is everyone else in Kinline's records; only those that acted are outside users. Zero stays zero." />
      {result ? <CensusStrip census={result.census} stale={result.stale} /> : <Notice tone="bad" title="The explorer did not answer">No earlier snapshot exists yet. Try again shortly, or recompute from the command below.</Notice>}
      <Card><Recompute origin={origin} /></Card>
      {result ? (
        <Card>
          <SheetTitle aside={<>Counted at block {result.census.block}. Addresses, not people.</>}>Who appears in Kinline, by tier</SheetTitle>
          <TierList participants={result.census.kinline.participants} />
        </Card>
      ) : null}
      <Card>
        <SheetTitle>TEAM wallets (tier A)</SheetTitle>
        <ul className="divide-y divide-line text-sm">
          {TEAM_WALLETS.map((w) => <li key={w.address} className="flex flex-wrap items-center gap-x-3 gap-y-1 py-2.5"><Pill tone="warn">{w.role}</Pill> <AddressLink address={w.address} /> {w.fundingTx ? <>funded by <TxLink hash={w.fundingTx} /></> : null}</li>)}
        </ul>
      </Card>
      {result ? (
        <Card>
          <SheetTitle>Rescue ledger</SheetTitle>
          {result.census.rescues.length === 0 ? <p className="text-sm text-dim">No rescue yet.</p> : (
            <ul className="divide-y divide-line text-sm">{result.census.rescues.map((r) => <li key={r.tx} className="flex flex-wrap items-baseline gap-x-3 gap-y-1 py-3"><span className="stamp text-emerald">Rescued</span><Who address={r.caller} link /> repaid {formatUsdc(BigInt(r.repaid))} QUSDC for <Who address={r.borrower} link /> <TxLink hash={r.tx} /></li>)}</ul>
          )}
          <p className="mt-4 text-xs text-faint">Computed from: {result.census.computedFrom.join("; ")}.</p>
        </Card>
      ) : null}
    </div>
  );
}
