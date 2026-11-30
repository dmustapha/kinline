// File: web/app/proof/page.tsx
// Proof for judges: addresses, deploy tx, claims with recompute commands, the QIE components with delete-smoke lines, limitations.
import { AddChainCard } from "@/components/AddChainCard";
import { AddressLink, Card, Details, PageHead, SheetTitle, TxLink } from "@/components/ui";
import { CLAIMS } from "@/lib/claims";
import { OFFICIAL } from "@/lib/chain";
import { DEPLOY_TX, FAILED_BORROWS, KIN_VAULT } from "@/lib/config";
import { PROOF_CALLS, PROOF_TXS, RESCUE_TX } from "@/lib/proof";
import { TEAM_WALLETS } from "@/lib/team";

export const metadata = { title: "Proof - Kinline" };

const COMPONENTS = [
  { name: "QIELend (qQUSDC, comptroller)", role: "The only thing the rescue calls: repayBorrowBehalf on the bound borrower's loan. The pledge activates only on borrowBalanceStored.", smoke: "Remove it and there is no loan to back; the whole product stops." },
  { name: "QUSDC (official stable coin)", role: "The loan unit and the unit every pledge ends up in.", smoke: "Remove it and the borrow returns nothing and the rescue has nothing to repay with." },
  { name: "QIEDEX (router and WQIE/QUSDC pool)", role: "Swaps a QIE pledge to QUSDC behind a price floor, and gives the second price opinion.", smoke: "A QIE-only backer cannot pledge; a QUSDC backer still can." },
  { name: "QIE Oracle (QIE/USD feed)", role: "Partial: one price opinion the guard compares with the pool.", smoke: "A stale read makes the cap and trigger unsafe; a safety layer, not the core move." },
  { name: "Official wallet tool (presentation only)", role: "Shown beside the chain's own reading on /status-truth. Not on the core path.", smoke: "The contradiction panel disappears; the loop is unaffected." },
];

const INDEX: [string, string][] = [
  ["contract", "Contract"], ["rescue", "The real rescue"], ["transactions", "Every transaction"], ["team", "Our own wallets"],
  ["add-chain", "Add QIE Mainnet"], ["claims", "Numbers and recompute"], ["status-truth", "Borrows that did nothing"],
  ["components", "QIE components"], ["limitations", "Limitations"],
];

export default function ProofPage() {
  return (
    <div>
      <PageHead title="Proof" lede="Everything a judge needs to check us without trusting us: the contract, every transaction in order, our own wallets labelled, each number with the command that recomputes it, and the limits stated plainly." />
      <div className="gap-12 lg:grid lg:grid-cols-12">
      <nav aria-label="On this page" className="hidden lg:col-span-3 lg:block">
        <ol className="sticky top-8 space-y-0.5 border-l border-line text-sm">
          {INDEX.map(([id, label]) => <li key={id}><a href={`#${id}`} className="-ml-px flex min-h-11 items-center border-l border-transparent pl-4 text-dim no-underline hover:border-amber hover:text-text">{label}</a></li>)}
        </ol>
      </nav>
      <div className="min-w-0 space-y-8 lg:col-span-9">
      <Card id="contract">
        <SheetTitle>Contract</SheetTitle>
        {KIN_VAULT ? (
          <p className="mt-2 text-sm">KinVault <AddressLink address={KIN_VAULT} label={KIN_VAULT} /> {DEPLOY_TX ? <>deployed in <TxLink hash={DEPLOY_TX} /></> : null}. The explorer page shows whether the source is verified; this page does not claim it.</p>
        ) : <p className="mt-2 text-sm text-dim">KinVault is not deployed yet. This page fills in when the address is set. Nothing here claims otherwise.</p>}
        <Details summary="Official addresses the contract is hard-wired to">
          <ul className="space-y-1">{Object.entries(OFFICIAL).map(([k, v]) => <li key={k}>{k}: <AddressLink address={v} label={v} /></li>)}</ul>
        </Details>
      </Card>
      <Card id="rescue">
        <SheetTitle>The real rescue, on mainnet</SheetTitle>
        <p className="mt-1 text-sm text-dim">A TEAM wallet in the stranger role pressed Rescue on a TEAM borrower with a TEAM-funded pledge. The vault repaid 0.04564 QUSDC of the loan through QIELend and paid the caller 0.002282 QUSDC. These are our own test wallets, not users.</p>
        {RESCUE_TX ? <p className="mt-2 text-sm">Rescue transaction <TxLink hash={RESCUE_TX} /></p> : null}
      </Card>
      <Card id="transactions" plane="well">
        <SheetTitle>Every transaction, in order</SheetTitle>
        <p className="mt-1 text-xs text-dim">{PROOF_TXS.length} mainnet transactions from evidence/proof-txs.json. Each opens on the explorer. Recompute a status with <code>cast receipt &lt;hash&gt; status --rpc-url https://rpc5mainnet.qie.digital</code>.</p>
        <ol className="divide-y divide-line text-sm">{PROOF_TXS.map((r) => <li key={r.tx} className="flex flex-wrap items-baseline gap-x-3 gap-y-0.5 py-2"><TxLink hash={r.tx} /> <span>{r.what}</span>{r.block ? <span className="ml-auto font-mono text-xs text-faint">block {r.block}</span> : null}</li>)}</ol>
        <Details summary="Refusals and the dry run (read-only calls that return no transaction)">
          <ul className="space-y-2">{PROOF_CALLS.map((c) => <li key={c.label}><p className="text-text">{c.what}{c.block ? ` at block ${c.block}` : ""}</p><p className="text-xs">{c.call}</p><code className="break-all text-xs">{c.output}</code></li>)}</ul>
        </Details>
      </Card>
      <Card id="team">
        <SheetTitle>Our own wallets, labelled</SheetTitle>
        <p className="mt-1 text-sm text-dim">Every address that touched Kinline so far is one of ours. The census counts none of them as users.</p>
        <ul className="mt-2 space-y-1 text-sm">{TEAM_WALLETS.map((w) => <li key={w.address}>{w.label} <AddressLink address={w.address} /></li>)}</ul>
      </Card>
      <AddChainCard />
      <p className="text-sm text-faint">The design kit this site is built from is on the <a href="/skin" className="inline-flex min-h-11 items-center">style sheet</a>.</p>
      <Card id="claims">
        <SheetTitle>Numbers, with the command that recomputes each one</SheetTitle>
        <p className="mt-1 text-xs text-dim">Snapshot at block {CLAIMS.block} from evidence/claims.json. Live recompute: <code>pnpm verify-claims</code> or <a href="/api/claims" className="inline-flex min-h-11 items-center">/api/claims</a>.</p>
        <div className="mt-3"><table className="block w-full text-left text-sm sm:table">
          <thead className="hidden text-xs text-faint sm:table-header-group"><tr className="border-b border-line-strong"><th className="py-2 pr-3 font-normal">What</th><th className="py-2 pr-3 font-normal">Value</th><th className="py-2 font-normal">Recompute</th></tr></thead>
          <tbody className="block sm:table-row-group">{CLAIMS.claims.map((c) => <tr key={c.id} className="block border-t border-line py-2 align-top sm:table-row sm:py-0"><td className="block py-1 pr-3 sm:table-cell sm:py-2">{c.label}</td><td className="block py-1 pr-3 font-mono text-text sm:table-cell sm:py-2.5">{c.value} {c.unit}</td><td className="block py-1 sm:table-cell sm:py-2"><code className="break-all text-xs text-dim">{c.recompute}</code></td></tr>)}</tbody>
        </table></div>
      </Card>
      <Card id="status-truth">
        <SheetTitle>Three real borrows that mined and did nothing</SheetTitle>
        <p className="mt-1 text-sm text-dim">Each has receipt status 1 and a QIELend failure event. Open one in <a href="/status-truth" className="inline-flex min-h-11 items-center">status-truth</a> to see the wallet tool and the chain side by side.</p>
        <ul className="mt-2 space-y-1 text-sm">{FAILED_BORROWS.map((h) => <li key={h}><TxLink hash={h} /> <a href={`/status-truth?tx=${h}`} className="inline-flex min-h-11 items-center">compare</a></li>)}</ul>
      </Card>
      <Card id="components">
        <SheetTitle>QIE components and what happens without each</SheetTitle>
        <ul className="divide-y divide-line text-sm">{COMPONENTS.map((c) => <li key={c.name} className="py-3"><p className="font-medium text-text">{c.name}</p><p className="text-dim">{c.role}</p><p className="text-dim">Without it: {c.smoke}</p></li>)}</ul>
      </Card>
      <Card id="limitations">
        <SheetTitle>Limitations, stated plainly</SheetTitle>
        <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-dim">
          <li>No liquidation has ever fired on QIELend. Kinline has not prevented one and never claims to.</li>
          <li>The QIE/USD feed is stale (over a day old at the snapshot block, see feed age above). The guard accepts it only because the pool price corroborates it, so the price-disagreement refusal has never fired.</li>
          <li>Demand today is zero. The census counts addresses, with our own wallets labelled.</li>
          <li>The keeper is unarmed: a scheduled read-only job watches pledges and presses nothing. Anyone can press Rescue by hand.</li>
          <li>A pledge is a gift once a rescue fires. It earns nothing.</li>
          <li>The price guard reads spot prices, not a time-weighted average. It bounds the loss; it does not remove manipulation risk.</li>
          <li>Not audited, not insured. There is no QIE ID integration.</li>
        </ul>
      </Card>
      </div>
      </div>
    </div>
  );
}
