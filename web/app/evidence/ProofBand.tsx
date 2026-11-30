// File: web/app/evidence/ProofBand.tsx
// #proof: the one real rescue as the money rope, its loan's tape (live logs plus the two recorded refusals), and every
// mainnet transaction in order, grouped into the four acts of the test, each opening on the explorer.
import { MoneyRope, Tape } from "@/components/harbour";
import { Wrap } from "@/components/Shell";
import { AddressLink, TxLink } from "@/components/ui";
import { OFFICIAL } from "@/lib/chain";
import { DEPLOY_TX, KIN_VAULT } from "@/lib/config";
import { PROOF_CALLS, PROOF_TXS, type ProofRow } from "@/lib/proof";
import { labelFor, TEAM_WALLETS } from "@/lib/team";
import type { RescueMoney, RescueTape } from "./data";

const ACTS: { title: string; test: (label: string) => boolean }[] = [
  { title: "Our wallets are funded and one borrows", test: (l) => l.startsWith("fund-") || l.startsWith("seed-") || l === "r1-funded-qusdc" },
  { title: "Two pledges tie on and activate", test: (l) => ["pledge-qusdc", "activate", "b-borrow", "pledge-qie", "activate-b"].includes(l) },
  { title: "The rescue", test: (l) => l === "rescue" },
  { title: "Repaid, released, wound down", test: () => true },
];

function groupActs(rows: ProofRow[]): { title: string; rows: ProofRow[] }[] {
  const out = ACTS.map((a) => ({ title: a.title, rows: [] as ProofRow[] }));
  for (const r of rows) out[ACTS.findIndex((a) => a.test(r.label))]?.rows.push(r);
  return out.filter((a) => a.rows.length > 0);
}

function Rope({ money }: { money: RescueMoney }) {
  const before = money.hfBefore ?? 0;
  const after = money.hfAfter ?? 0;
  return (
    <figure className="ground-harbour p-6 sm:p-9">
      <MoneyRope pledge={money.pledge} repaid={money.repaid} tip={money.tip} home={money.home} hfBefore={before} hfAfter={after}
        label={`A ${money.pledge} pledge split into ${money.repaid} repaid into the loan, a ${money.tip} tip to whoever pressed, and ${money.home} returned to the backer. Health went from ${before.toFixed(2)} to ${after.toFixed(2)}.`} />
      <figcaption className="relative mt-6 flex flex-wrap items-center gap-x-6 gap-y-2 border-t border-line pt-5 text-sm text-dim">
        <span>Rescued at block <span className="font-mono text-text">{money.block.toLocaleString("en-US")}</span></span>
        <span className="flex items-center gap-2">Pressed by <span className="tag-team">TEAM</span> {labelFor(money.caller).replace(/^TEAM /, "")}</span>
        <span className="flex items-center gap-2">The transaction <TxLink hash={money.tx} /></span>
      </figcaption>
    </figure>
  );
}

function Act({ act, n }: { act: { title: string; rows: ProofRow[] }; n: number }) {
  const loud = act.title === "The rescue";
  return (
    <section aria-label={act.title} className={loud ? "well border-l-3 border-l-sodium px-5 py-4" : ""}>
      <h4 className="flex items-baseline gap-3 text-base font-semibold text-text"><span className="font-mono text-sm text-sodium">{n}</span>{act.title}</h4>
      <ol className="mt-2 divide-y divide-line">
        {act.rows.map((r) => (
          <li key={r.tx} className={`flex items-center gap-x-3 text-sm ${loud ? "flex-wrap py-2" : "py-0.5"}`}>
            <span className="w-20 shrink-0 font-mono text-xs text-faint">{r.block?.toLocaleString("en-US") ?? ""}</span>
            <span className={loud ? "order-last w-full pt-1 text-base text-text" : "min-w-0 flex-1 text-dim"}>{r.what.replace(/^THE RESCUE: /, "")}</span>
            <span className="ml-auto shrink-0 whitespace-nowrap"><TxLink hash={r.tx} /></span>
          </li>
        ))}
      </ol>
    </section>
  );
}

function Ledger() {
  return (
    <div>
      <h3 className="text-xl font-semibold text-text">Every transaction, in order</h3>
      <p className="mt-2 max-w-prose text-sm text-dim">{PROOF_TXS.length} mainnet transactions from evidence/proof-txs.json, all from our own labelled wallets. Recheck any status with <code className="break-all text-text">cast receipt &lt;hash&gt; status --rpc-url https://rpc5mainnet.qie.digital</code></p>
      <div className="mt-6 grid gap-x-10 gap-y-8 md:grid-cols-2">
        {[[0, 1], [2, 3]].map((col) => (
          <div key={col.join()} className="space-y-8">
            {col.map((i) => groupActs(PROOF_TXS)[i]).filter((a) => a !== undefined).map((act) => <Act key={act.title} act={act} n={ACTS.findIndex((a) => a.title === act.title) + 1} />)}
          </div>
        ))}
      </div>
    </div>
  );
}

function Wallets() {
  return (
    <div className="mt-10 grid gap-6 border-t border-line pt-8 md:grid-cols-3">
      <div>
        <h4 className="text-base font-semibold text-text">The contract</h4>
        {KIN_VAULT ? (
          <dl className="mt-1 text-sm text-dim">
            <div className="flex items-center gap-3"><dt>KinVault</dt><dd><AddressLink address={KIN_VAULT} /></dd></div>
            {DEPLOY_TX ? <div className="flex items-center gap-3"><dt>Deployed in</dt><dd><TxLink hash={DEPLOY_TX} /></dd></div> : null}
            <dd className="text-xs text-faint">The explorer shows whether the source is verified; this page does not claim it.</dd>
          </dl>
        ) : <p className="mt-1 text-sm text-dim">KinVault is not deployed yet.</p>}
      </div>
      <details className="text-sm md:col-span-1">
        <summary>Our own wallets, by name</summary>
        <ul className="mt-1 border-l border-line pl-4 text-dim">{TEAM_WALLETS.map((w) => <li key={w.address} className="flex flex-wrap items-center gap-x-2">{w.label} <AddressLink address={w.address} /></li>)}</ul>
      </details>
      <details className="text-sm">
        <summary>Official addresses the vault is wired to</summary>
        <ul className="mt-1 border-l border-line pl-4 text-dim">{Object.entries(OFFICIAL).map(([k, v]) => <li key={k} className="flex flex-wrap items-center gap-x-2">{k} <AddressLink address={v} /></li>)}</ul>
      </details>
    </div>
  );
}

export function ProofBand({ money, tape }: { money: RescueMoney | null; tape: RescueTape }) {
  return (
    <section id="proof" aria-labelledby="proof-h" className="ground-deck scroll-mt-6">
      <Wrap className="relative py-24 lg:py-28">
        <div className="grid gap-12 lg:grid-cols-12 lg:gap-16">
          <div className="lg:col-span-5">
            <h2 id="proof-h" className="max-w-md text-3xl font-semibold tracking-tight text-text">The one real rescue, and every transaction around it.</h2>
            <p className="mt-5 max-w-prose text-base text-dim">A backer put aside {money?.pledge ?? "a pledge"} dollars for one loan. A wallet in the stranger&apos;s role pressed Rescue; the vault repaid part of the loan through QIELend, paid the presser a tip, and the rest went home when the loan was repaid.</p>
            <p className="mt-4 max-w-prose text-base text-dim">The borrower, the backer and the presser were <strong className="font-medium text-text">all our own wallets, labelled TEAM</strong>. It proves the call works against real QIELend. It does not show anyone outside using it.</p>
          </div>
          <div className="lg:col-span-7">{money ? <Rope money={money} /> : <p className="text-dim">No rescue has happened yet.</p>}</div>
        </div>
        <div className="mt-20 grid gap-12 lg:grid-cols-12 lg:gap-16">
          <div className="lg:col-span-4">
            <Tape entries={tape.entries} closed={tape.closed} />
            <p className="mt-5 text-xs text-faint">The tape of {money ? labelFor(money.borrower) : "the rescued loan"}: {tape.source === "chain" ? "its vault events read from chain logs now" : "the explorer did not answer, so these rows come from evidence/proof-txs.json"}. Entries marked recorded are refused presses: read-only calls that revert and leave no transaction. Recorded from our own TEAM loan at the blocks shown.</p>
          </div>
          <div className="lg:col-span-8">
            <Ledger />
            <details className="mt-6 text-sm">
              <summary>The refusals and the dry run, as calls and their output</summary>
              <ul className="mt-2 space-y-3 border-l border-line pl-4 text-dim">{PROOF_CALLS.map((c) => <li key={c.label}><p className="text-text">{c.what}{c.block ? ` at block ${c.block.toLocaleString("en-US")}` : ""}</p><p className="text-xs">{c.call}</p><code className="break-all text-xs">{c.output}</code></li>)}</ul>
            </details>
            <Wallets />
          </div>
        </div>
      </Wrap>
    </section>
  );
}
