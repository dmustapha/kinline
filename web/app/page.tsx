// File: web/app/page.tsx
// Landing. First visit shows real state with no wallet: the one-line rule, the honest premise, the Ledger Line performing
// one rescue, who does what, the census as a count sheet, and the letter for families abroad. One primary action.
import Link from "next/link";
import { CensusStrip } from "@/components/CensusStrip";
import { LedgerStrip } from "@/components/LedgerLine";
import { LinkButton, Notice } from "@/components/ui";
import { getCensus } from "@/lib/census";
import { explorerTx } from "@/lib/chain";
import { TARGET_HF, TRIGGER_HF } from "@/lib/config";
import { claimValue, CLAIMS } from "@/lib/claims";
import { formatAge } from "@/lib/format";
import { readPrices } from "@/lib/prices";
import { RESCUE_TX } from "@/lib/proof";

export const revalidate = 60;

async function loadCensus() {
  try {
    return await getCensus();
  } catch {
    return null;
  }
}

/** The feed age is read live on each revalidation (60 s); a deploy-time snapshot would only grow staler (livetest L-2).
 * If the RPC does not answer, the committed snapshot is shown with its block stamp in plain text, never as "now". */
async function loadFeedAge(): Promise<{ seconds: number; snapshotBlock: string | null }> {
  try {
    return { seconds: (await readPrices()).feedAgeSeconds, snapshotBlock: null };
  } catch {
    return { seconds: Number(claimValue("feed-age")), snapshotBlock: CLAIMS.block };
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
      <ol className="well mt-8 border-t border-line-strong px-5 sm:px-8">
        {HANDS.map((h, i) => (
          <li key={h.who} className="grid gap-x-8 gap-y-2 border-b border-line py-6 md:grid-cols-12 md:items-baseline">
            <p className="flex items-baseline gap-3 md:col-span-3"><span className="font-mono text-xs text-amber">{i + 1}</span><span className="text-2xl font-medium text-text">{h.who}</span></p>
            <p className="text-base text-dim md:col-span-5">{h.does}</p>
            <p className="text-sm text-text md:col-span-4 md:text-right"><span className="mr-2 text-garnet">The limit.</span>{h.never}</p>
          </li>
        ))}
      </ol>
      <div aria-hidden="true" className="rule-single mt-1.5" />
      <p className="mt-2 text-right text-xs text-garnet">{TRIGGER_HF}: the only line a rescue answers to</p>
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
        <p className="mt-5 border-t border-dashed border-line-strong pt-4 text-sm text-dim" role="note">
          <strong className="text-text">Proposal, not built:</strong> a protocol or treasury could fund pledges for new borrowers. Nothing like that exists today, and no such backer is claimed.
        </p>
      </div>
    </section>
  );
}

export default async function Landing() {
  const [result, feedAge] = await Promise.all([loadCensus(), loadFeedAge()]);
  // The primary action opens the list of loans with a pledge (it always has something to show), not one staged position
  // that may be idle between demos (persona critic r1: a stranger hit a dead end).
  const cta = "/app/rescue";
  return (
    <div className="space-y-16 sm:space-y-24">
      <section aria-labelledby="hero-title">
        <div className="mx-auto max-w-6xl text-center">
          <h1 id="hero-title" className="text-hero font-normal text-text">
            <span className="max-sm:block">A bound backer&apos;s pledge</span>{" "}
            <span className="text-amber-bright max-sm:block">can repay your QIELend loan, and only that,</span>{" "}
            <span className="max-sm:block">when the loan nears the line and anyone presses Rescue.</span>
          </h1>
          <p className="mx-auto mt-5 max-w-2xl text-base text-dim">
            No liquidation has fired on QIELend yet. Once a loan&apos;s health falls below 1.0, any stranger can liquidate it. <span className="mt-1 block">The price behind every loan is about {formatAge(feedAge.seconds)} old{feedAge.snapshotBlock ? ` (as of block ${feedAge.snapshotBlock})` : ""}.</span>
          </p>
          <div className="mt-7 flex flex-wrap items-center justify-center gap-x-5 gap-y-3">
            <LinkButton href={cta}>See loans near the line</LinkButton>
            <LinkButton href="/app/borrow" variant="ghost">Borrow against QIE</LinkButton>
            <Link href="/app/pledge" className="inline-flex min-h-11 items-center text-sm text-dim underline decoration-line-strong hover:text-text">Back someone&apos;s loan</Link>
          </div>
        </div>
        <div className="mt-4 sm:mt-6">
          <LedgerStrip rescueTxHref={RESCUE_TX ? explorerTx(RESCUE_TX) : null} />
        </div>
      </section>
      <ThreeHands />
      <section aria-labelledby="count-title" className="ground-lamp bleed-x px-4 py-8 sm:px-6">
        <div className="mx-auto max-w-read">
          <h2 id="count-title" className="text-3xl font-medium text-text">Who has used it, counted from the chain</h2>
          <p className="mt-3 text-dim">Health {TRIGGER_HF} is the rescue line and {TARGET_HF} is the target. These counts are what has actually happened so far, with our own wallets labelled and never counted as users.</p>
          <div className="mt-6">
            {result ? <CensusStrip census={result.census} stale={result.stale} variant="landing" /> : <Notice tone="warn" title="Census unavailable">The explorer did not answer. The numbers on the <a href="/proof">proof page</a> are a stamped snapshot you can recompute.</Notice>}
          </div>
          <p className="mt-3 text-right"><Link href="/census" className="inline-flex min-h-11 items-center">Open the full census and recompute it</Link></p>
        </div>
      </section>
      <FamiliesLetter />
    </div>
  );
}
