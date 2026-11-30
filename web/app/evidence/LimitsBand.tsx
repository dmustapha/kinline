// File: web/app/evidence/LimitsBand.tsx
// #limits: what this is not, and what each QIE component carries (with what breaks if it is removed).
import { Wrap } from "@/components/Shell";

const LIMITS = [
  "No liquidation has ever fired on QIELend. Kinline has not prevented one and never claims to.",
  "Demand today is zero. The census counts addresses, with our own wallets labelled.",
  "The keeper is unarmed: a scheduled read-only job watches pledges and presses nothing. Anyone can press Rescue by hand.",
  "A pledge is a gift once a rescue fires. It earns nothing.",
  "The QIE/USD feed is stale (over a day old at the snapshot block). The guard accepts it only because the pool price corroborates it, so the price-disagreement refusal has never fired.",
  "The price guard reads spot prices, not a time-weighted average. It bounds the loss; it does not remove manipulation risk.",
  "Not audited, not insured. There is no QIE ID integration.",
];

const COMPONENTS = [
  { name: "QIELend", role: "The only thing a rescue calls: repayBorrowBehalf on the bound borrower's loan.", without: "there is no loan to back; the product stops." },
  { name: "QUSDC", role: "The loan unit, and what every pledge ends up in.", without: "the borrow returns nothing and a rescue has nothing to repay with." },
  { name: "QIEDEX", role: "Swaps a QIE pledge to QUSDC behind a price floor; the second price opinion.", without: "a QIE-only backer cannot pledge; a QUSDC backer still can." },
  { name: "QIE Oracle", role: "One price opinion the guard compares with the pool.", without: "the cap and trigger lose their cross-check." },
  { name: "Official wallet tool", role: "Shown beside the chain in the comparison above. Not on the core path.", without: "the comparison disappears; the loop is unaffected." },
];

export function LimitsBand() {
  return (
    <section id="limits" aria-labelledby="limits-h" className="ground-drive scroll-mt-6 border-t border-line">
      <Wrap className="grid gap-12 py-24 lg:grid-cols-12 lg:gap-16 lg:py-28">
        <div className="lg:col-span-6">
          <h2 id="limits-h" className="text-3xl font-semibold tracking-tight text-text">The limits, stated plainly.</h2>
          <ul className="mt-8 space-y-4">
            {LIMITS.map((l) => <li key={l} className="flex gap-4 text-base text-dim"><span aria-hidden="true" className="mt-2.5 h-px w-5 shrink-0 bg-garnet" />{l}</li>)}
          </ul>
        </div>
        <div className="lg:col-span-6">
          <h3 className="text-xl font-semibold text-text">What each QIE part carries</h3>
          <dl className="mt-6 divide-y divide-line border-y border-line">
            {COMPONENTS.map((c) => (
              <div key={c.name} className="grid gap-x-6 gap-y-1 py-4 sm:grid-cols-12">
                <dt className="text-base font-medium text-text sm:col-span-4">{c.name}</dt>
                <dd className="text-sm text-dim sm:col-span-8">{c.role} <span className="text-faint">Without it, {c.without}</span></dd>
              </div>
            ))}
          </dl>
        </div>
      </Wrap>
    </section>
  );
}
