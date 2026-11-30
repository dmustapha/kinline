// File: web/app/page.tsx
// Landing. First visit shows real state with no wallet: the one-line rule, the honest premise, the Ledger Line performing
// one rescue, who does what, the census as a count sheet, and the letter for families abroad. One primary action.
import Link from "next/link";
import { CensusSeal, CensusStrip } from "@/components/CensusStrip";
import { LedgerStrip } from "@/components/LedgerLine";
import { LinkButton, Notice } from "@/components/ui";
import { getCensus } from "@/lib/census";
import { explorerTx } from "@/lib/chain";
import { TARGET_HF, TRIGGER_HF } from "@/lib/config";
import { claimValue, CLAIMS } from "@/lib/claims";
import { formatAge } from "@/lib/format";
import { RESCUE_TX } from "@/lib/proof";

export const revalidate = 60;

async function loadCensus() {
  try {
    return await getCensus();
  } catch {
    return null;
  }
}

const HANDS = [
  { who: "The borrower", does: "Holds QIE, wants dollars, does not want to sell. Borrows on QIELend with a cap that leaves room, and sees the price where the loan turns dangerous.", never: "Their QIE never goes to Kinline. It stays in their own QIELend position." },
  { who: "The backer", does: "One person, bound to that borrower's address, locks a small pledge. It is a gift that can repay that one loan.", never: "The pledge can never go anywhere else. Whatever is not spent comes back to them." },
  { who: "Anyone", does: `When the loan's health drops under ${TRIGGER_HF} and a pledge is active, any wallet can press Rescue and earn a small tip. QIELend must answer yes or the whole press is undone.`, never: "No one can press while the loan is above the line, or twice within an hour." },
];

function ThreeHands() {
  return (
    <section aria-labelledby="hands-title" className="mx-auto max-w-page">
      <div className="max-w-read">
        <h2 id="hands-title" className="text-3xl font-medium text-text">Three people, one loan</h2>
        <p className="mt-2 text-dim">Each has one thing they can do and one thing they can never do.</p>
      </div>
      <ol className="mt-8 grid divide-y divide-line border-y border-line-strong md:grid-cols-3 md:divide-x md:divide-y-0">
        {HANDS.map((h, i) => (
          <li key={h.who} className="flex flex-col gap-4 py-7 md:px-7 md:first:pl-0 md:last:pr-0">
            <p className="flex items-baseline gap-3"><span className="font-mono text-xs text-amber">{i + 1}</span><span className="text-2xl font-medium text-text">{h.who}</span></p>
            <p className="text-base text-dim">{h.does}</p>
            <div className="mt-auto border-t border-dashed border-line-strong pt-4">
              <p className="text-xs text-garnet">The limit</p>
              <p className="mt-1 text-sm text-text">{h.never}</p>
            </div>
          </li>
        ))}
      </ol>
    </section>
  );
}

function FamiliesLetter() {
  return (
    <section id="families-abroad" aria-labelledby="families-title" className="mx-auto max-w-read">
      <div className="ground-letter rounded-b-xl border-x border-b border-line px-6 pb-8 pt-10 sm:px-10">
        <h2 id="families-title" className="text-2xl font-medium text-text">For families spread across borders</h2>
        <p className="mt-4 text-base text-dim">
          Someone abroad who would otherwise send money for a loan payment could pledge here instead. The borrower keeps their QIE, whatever the pledge does not spend returns
          to the backer, and it can only ever repay that one loan. This is the mechanism as designed; no outside backer has used it yet.
        </p>
        <p className="mt-5 border-t border-dashed border-line-strong pt-4 text-xs text-faint" role="note">
          <strong className="text-text">Proposal, not built:</strong> a protocol or treasury could fund pledges for new borrowers. Nothing like that exists today, and no such backer is claimed.
        </p>
      </div>
    </section>
  );
}

export default async function Landing() {
  const result = await loadCensus();
  // The primary action opens the list of loans with a pledge (it always has something to show), not one staged position
  // that may be idle between demos (persona critic r1: a stranger hit a dead end).
  const cta = "/app/rescue";
  return (
    <div className="space-y-24 sm:space-y-32">
      <section aria-labelledby="hero-title">
        <div className="mx-auto max-w-6xl text-center">
          <h1 id="hero-title" className="text-display font-normal text-text">
            A bound backer&apos;s pledge <span className="text-amber-bright">can repay your QIELend loan, and only that,</span>{" "}
            <span className="text-dim">when the loan nears the line and anyone presses Rescue.</span>
          </h1>
          <p className="mx-auto mt-5 max-w-2xl text-base text-dim">
            No liquidation has fired on QIELend yet. Once a loan crosses the line, any stranger can trigger one. <span title={`read at block ${CLAIMS.block}`}>The price behind every loan is about {formatAge(Number(claimValue("feed-age")))} old.</span>
          </p>
          <div className="mt-7 flex flex-wrap items-center justify-center gap-x-5 gap-y-3">
            <LinkButton href={cta}>See loans near the line</LinkButton>
            <LinkButton href="/app/borrow" variant="ghost">Borrow against QIE</LinkButton>
            <Link href="/app/pledge" className="inline-flex min-h-11 items-center text-sm text-dim underline decoration-line-strong hover:text-text">Back someone&apos;s loan</Link>
          </div>
          <p className="mt-3 text-xs text-faint">New to QIE? <Link href="/proof#add-chain" className="inline-flex min-h-11 items-center">Add QIE Mainnet to your wallet</Link> first.</p>
        </div>
        <div className="mt-6 sm:mt-8">
          <LedgerStrip rescueTxHref={RESCUE_TX ? explorerTx(RESCUE_TX) : null} />
        </div>
      </section>
      <ThreeHands />
      <section aria-labelledby="count-title" className="mx-auto grid max-w-page items-center gap-10 md:grid-cols-12">
        <div className="md:col-span-5">
          {result ? <CensusSeal external={result.census.kinline.externalCount} state={result.census.state} /> : null}
        </div>
        <div className="md:col-span-7">
          <h2 id="count-title" className="text-3xl font-medium text-text">Who has used it, counted from the chain</h2>
          <p className="mt-2 text-dim">Health {TRIGGER_HF} is the rescue line and {TARGET_HF} is the target. These counts are what has actually happened so far.</p>
          <div className="mt-6">
            {result ? <CensusStrip census={result.census} stale={result.stale} variant="landing" /> : <Notice tone="warn" title="Census unavailable">The explorer did not answer. The numbers on the <a href="/proof">proof page</a> are a stamped snapshot you can recompute.</Notice>}
          </div>
        </div>
      </section>
      <FamiliesLetter />
    </div>
  );
}
