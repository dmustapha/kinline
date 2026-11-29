// File: web/app/census/page.tsx
import { CensusStrip } from "@/components/CensusStrip";
import { Recompute } from "@/components/Recompute";
import { Card, Notice, Pill } from "@/components/ui";
import { AddressLink, TxLink } from "@/components/ui";
import { Who } from "@/components/Who";
import { getCensus } from "@/lib/census";
import { formatUsdc } from "@/lib/format";
import type { Participant, Tier } from "@/lib/census-core";
import { TEAM_WALLETS } from "@/lib/team";
import { headers } from "next/headers";

export const dynamic = "force-dynamic";

const TIERS: { tier: Tier; title: string; note: string }[] = [
  { tier: "A", title: "Tier A: TEAM wallets", note: "Ours, listed and labelled." },
  { tier: "B", title: "Tier B: funded by TEAM within two hops", note: "Not ours on paper, but our money started them. Never counted as external." },
  { tier: "C", title: "Tier C: external", note: "Everyone else who used Kinline. This is the only tier that counts as outside users." },
];

function TierList({ participants }: { participants: Participant[] }) {
  return (
    <div className="mt-3 space-y-4">
      {TIERS.map(({ tier, title, note }) => {
        const rows = participants.filter((p) => p.tier === tier);
        return (
          <div key={tier}>
            <p className="text-sm font-semibold">{title} <Pill tone={tier === "C" ? "info" : "warn"}>{rows.length}</Pill></p>
            <p className="text-xs text-dim">{note}</p>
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
    <div className="space-y-6">
      <h1 className="font-serif text-3xl">Census</h1>
      <p className="max-w-2xl text-dim">Every number here is computed from chain logs, never typed in. Tier A wallets are ours and labelled. Tier B wallets were funded by us within two hops. Tier C is everyone else who used Kinline. Zero stays zero.</p>
      {result ? <CensusStrip census={result.census} stale={result.stale} /> : <Notice tone="bad" title="The explorer did not answer">No earlier snapshot exists yet. Try again shortly, or recompute from the command below.</Notice>}
      <Card><Recompute origin={origin} /></Card>
      {result ? (
        <Card>
          <p className="font-serif text-lg">Who used Kinline, by tier</p>
          <p className="mt-1 text-xs text-dim">Counted at block {result.census.block}. Addresses, not people.</p>
          <TierList participants={result.census.kinline.participants} />
        </Card>
      ) : null}
      <Card>
        <p className="font-serif text-lg">TEAM wallets (tier A)</p>
        <ul className="mt-2 space-y-1 text-sm">
          {TEAM_WALLETS.map((w) => <li key={w.address}><Pill tone="warn">{w.role}</Pill> <AddressLink address={w.address} /> {w.fundingTx ? <>funded by <TxLink hash={w.fundingTx} /></> : null}</li>)}
        </ul>
      </Card>
      {result ? (
        <Card>
          <p className="font-serif text-lg">Rescue ledger</p>
          {result.census.rescues.length === 0 ? <p className="mt-2 text-sm text-dim">No rescue yet.</p> : (
            <ul className="mt-2 space-y-1 text-sm">{result.census.rescues.map((r) => <li key={r.tx}><Who address={r.caller} link /> repaid {formatUsdc(BigInt(r.repaid))} QUSDC for <Who address={r.borrower} link /> <TxLink hash={r.tx} /></li>)}</ul>
          )}
          <p className="mt-3 text-xs text-dim">Computed from: {result.census.computedFrom.join("; ")}.</p>
        </Card>
      ) : null}
    </div>
  );
}
