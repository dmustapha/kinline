// File: web/app/page.tsx
// Landing (Waterline v2, proposals-v2/concept-1-landing.html). Hero = the live market: every open QIELend loan as a float
// at its real health, under the lamp, beside the one-line rule and the honest premise. Then four bands, each a different
// composition and ground: where the one pledge went (deck), three people on one rope (ripple well), the register with the
// TEAM banner above it (ledger). "What this is not" is the Shell footer on every route. One primary action.
import Link from "next/link";
import { AnatomyBand } from "@/components/landing/AnatomyBand";
import { loadBoard, loadCensus, rescueMoney } from "@/components/landing/data";
import { HeroBoard, HeroBoardDown } from "@/components/landing/HeroBoard";
import { MoneyBand } from "@/components/landing/MoneyBand";
import { RegisterBand } from "@/components/landing/RegisterBand";
import { Wrap } from "@/components/Shell";
import { TRIGGER_HF, TARGET_HF } from "@/lib/config";
import { claimValue, CLAIMS } from "@/lib/claims";
import { formatAge } from "@/lib/format";
import { readPrices } from "@/lib/prices";

export const revalidate = 60;

/** The feed age is read live on each revalidation (60 s); a deploy-time snapshot would only grow staler (livetest L-2).
 * If the RPC does not answer, the committed snapshot is shown with its block stamp in plain text, never as "now". */
async function loadFeedAge(): Promise<{ seconds: number; snapshotBlock: string | null }> {
  try {
    return { seconds: (await readPrices()).feedAgeSeconds, snapshotBlock: null };
  } catch {
    return { seconds: Number(claimValue("feed-age")), snapshotBlock: CLAIMS.block };
  }
}

function FamiliesLetter() {
  return (
    <aside id="families-abroad" aria-labelledby="families-title" className="ground-letter mx-auto mt-20 max-w-read rounded-xl border border-line px-6 py-7 sm:px-9">
      <h3 id="families-title" className="text-lg font-semibold tracking-tight text-text">For families spread across borders</h3>
      <p className="mt-2 text-base text-dim">
        Someone abroad who would otherwise send money for a loan payment could pledge here instead. The borrower keeps their QIE, whatever the pledge does not spend returns
        to the backer, and it can only ever repay that one loan. This is the mechanism as designed; no outside backer has used it yet.
      </p>
      <p className="mt-4 border-t border-dashed border-line-strong pt-3 text-sm text-dim" role="note">
        <strong className="font-medium text-text">Proposal, not built:</strong> a protocol or treasury could fund pledges for new borrowers. Nothing like that exists today, and no such backer is claimed.
      </p>
    </aside>
  );
}

export default async function Landing() {
  const [read, feedAge] = await Promise.all([loadCensus(), loadFeedAge()]);
  const board = await loadBoard(read?.census ?? null, read?.stale ?? false);
  return (
    <>
      <section aria-labelledby="hero-title" className="ground-hero">
        <div aria-hidden="true" className="grain" />
        <Wrap className="relative grid items-center gap-12 pb-12 pt-10 lg:min-h-195 lg:grid-cols-12 lg:gap-12">
          <div className="lg:col-span-5">
            <p className="mb-5 text-sm text-dim">For loans on QIELend, QIE mainnet</p>
            <h1 id="hero-title" className="max-w-lg text-display font-semibold tracking-display text-text">
              A relative&apos;s pledge can repay one loan, <span className="text-sodium">and nothing else.</span>
            </h1>
            <p className="mt-6 max-w-prose text-lg text-text">
              No liquidation has fired on QIELend yet. Once a loan&apos;s health falls below 1.0, any stranger can liquidate it.
            </p>
            <p className="mt-3 max-w-prose text-base text-dim">
              A backer&apos;s pledge waits beside one loan, and works only when the loan nears the line and anyone presses Rescue: under {TRIGGER_HF}, one press lifts it back to {TARGET_HF}.
            </p>
            <div className="mt-8">
              <Link href="/loans" className="btn btn-primary btn-lg no-underline">See the loans near the line <span aria-hidden="true">&rarr;</span></Link>
            </div>
            <p className="mt-3 flex flex-wrap items-center gap-x-3 text-sm text-faint">
              <Link href="/app/borrow" className="inline-flex min-h-11 items-center text-dim">Borrow against your QIE</Link>
              <span aria-hidden="true">&middot;</span>
              <Link href="/loans?filter=backable" className="inline-flex min-h-11 items-center text-dim">Someone sent me a link</Link>
            </p>
            <p className="mt-5 max-w-prose text-sm text-faint">
              The price behind every QIELend loan is <span className="font-medium text-dim">about {formatAge(feedAge.seconds)} old{feedAge.snapshotBlock ? ` (as of block ${feedAge.snapshotBlock})` : ""}</span>, computed live. That is why the line sits at {TRIGGER_HF}, well above the water.
            </p>
          </div>
          <div className="lg:col-span-7">
            {board.ok ? <HeroBoard loans={board.loans} block={board.block} stale={board.stale} trigger={TRIGGER_HF} /> : <HeroBoardDown />}
          </div>
        </Wrap>
      </section>
      <MoneyBand money={rescueMoney(read?.census ?? null)} />
      <AnatomyBand letter={<FamiliesLetter />} />
      <RegisterBand census={read?.census ?? null} stale={read?.stale ?? false} />
    </>
  );
}
