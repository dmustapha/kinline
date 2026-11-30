// File: web/app/page.tsx
// Landing (Two Ends, proposals-v2/concept-3-landing.html). Hero = the rule, the honest premise and the Two Ends cord: the
// one real rescue drawn from the chain, borrower's end copper, backer's end cream, the loan at its recorded health and a
// ghost where one press took it; then the two doors (borrow, or open the link you were sent). Below: the live market
// board, where the one pledge went, the anatomy and the register. One primary action.
import Link from "next/link";
import { AnatomyBand } from "@/components/landing/AnatomyBand";
import { loadBoard, loadCensus, rescueEnds, rescueMoney } from "@/components/landing/data";
import { HeroBoard, HeroBoardDown } from "@/components/landing/HeroBoard";
import { MoneyBand } from "@/components/landing/MoneyBand";
import { RegisterBand } from "@/components/landing/RegisterBand";
import { Wrap } from "@/components/Shell";
import { TwoEnds } from "@/components/TwoEnds";
import { TRIGGER_HF, TARGET_HF } from "@/lib/config";
import { claimValue, CLAIMS } from "@/lib/claims";
import { formatAge } from "@/lib/format";
import { labelFor } from "@/lib/team";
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
      <h3 id="families-title" className="text-xl text-text">For families spread across borders</h3>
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

function Halves() {
  return (
    <div className="grid items-start gap-10 pb-24 pt-4 lg:grid-cols-12 lg:gap-0">
      <div className="lg:col-span-5 lg:px-10 lg:text-right">
        <h2 className="text-3xl text-text">If you borrow</h2>
        <p className="mt-2.5 max-w-prose text-base text-dim lg:ml-auto">Get dollars against your QIE without selling it. Kinline tells you how much leaves room to spare, then gives you a link to send to someone who wants to help.</p>
        <Link href="/borrow" className="btn btn-ghost btn-lg mt-4 no-underline">Borrow against your QIE</Link>
      </div>
      <div className="hidden justify-center pt-2 lg:col-span-2 lg:flex">
        <span aria-hidden="true" className="inline-flex size-11 items-center justify-center rounded-full border border-line-strong font-display text-dim">or</span>
      </div>
      <div className="lg:col-span-5 lg:px-10">
        <h2 className="text-3xl text-cream">If someone sent you a link</h2>
        <p className="mt-2.5 max-w-prose text-base text-dim">See their loan first. Then, if you choose, put aside a gift that can only ever repay that loan. What is not spent comes back to you.</p>
        <Link href="/loans?filter=backable" className="btn btn-ghost btn-lg mt-4 no-underline">Someone sent me a link</Link>
      </div>
    </div>
  );
}

export default async function Landing() {
  const [read, feedAge] = await Promise.all([loadCensus(), loadFeedAge()]);
  const board = await loadBoard(read?.census ?? null, read?.stale ?? false);
  const money = rescueMoney(read?.census ?? null);
  const ends = rescueEnds(read?.census ?? null);
  const end = (a: string) => ({ short: labelFor(a) });
  return (
    <>
      <section aria-labelledby="hero-title" className="ground-dip">
        <div aria-hidden="true" className="grain" />
        <Wrap className="relative pt-8 text-center">
          <h1 id="hero-title" className="mx-auto max-w-4xl text-display text-text">
            A relative&apos;s pledge can repay one loan, <span className="text-sodium">and nothing else.</span>
          </h1>
          <p className="mx-auto mt-6 max-w-2xl text-lg text-text">
            No liquidation has fired on QIELend yet. Once a loan&apos;s health falls below 1.0, any stranger can liquidate it.
          </p>
          <p className="mx-auto mt-3 max-w-2xl text-base text-dim">
            A backer&apos;s pledge waits beside one loan, and works only when the loan nears the line and anyone presses Rescue: under {TRIGGER_HF}, one press lifts it back to {TARGET_HF}.
          </p>
          <div className="mt-8 flex flex-col items-center gap-2.5">
            <Link href="/loans" className="btn btn-primary btn-lg no-underline">See the loans near the line <span aria-hidden="true">&rarr;</span></Link>
            <span className="text-sm text-faint">No wallet needed to look.</span>
          </div>
        </Wrap>
        <div className="relative mt-4">
          {money && ends ? (
            <TwoEnds hf={money.hfBefore} after={money.hfAfter} pledge={money.pledge}
              borrower={end(ends.borrower)} backer={ends.backer ? end(ends.backer) : null}
              label={`Two people hold one cord. The borrower's loan hung at health ${money.hfBefore.toFixed(2)}, under the ${TRIGGER_HF} line, with the backer's ${money.pledge} pledge tied on. After one press it rose to ${money.hfAfter.toFixed(2)}.`}
              caption={`The one real rescue, drawn from the chain at block ${money.block.toLocaleString("en-US")}. Both ends are our own TEAM wallets.`} />
          ) : null}
        </div>
        <Wrap className="relative">
          <Halves />
        </Wrap>
      </section>
      <section aria-labelledby="market-title" className="ground-hero">
        <Wrap className="grid items-center gap-12 py-20 lg:grid-cols-12 lg:gap-12">
          <div className="lg:col-span-4">
            <h2 id="market-title" className="text-3xl text-text">Every open loan, at its real height</h2>
            <p className="mt-4 max-w-prose text-base text-dim">Each QIELend loan as it reads now, lowest health on the left. Under {TRIGGER_HF} a backed loan can be lifted by anyone.</p>
            <p className="mt-5 max-w-prose text-sm text-faint">
              The price behind every QIELend loan is <span className="font-medium text-dim">about {formatAge(feedAge.seconds)} old{feedAge.snapshotBlock ? ` (as of block ${feedAge.snapshotBlock})` : ""}</span>, computed live. That is why the line sits at {TRIGGER_HF}, well above the water.
            </p>
          </div>
          <div className="lg:col-span-8">
            {board.ok ? <HeroBoard loans={board.loans} block={board.block} stale={board.stale} trigger={TRIGGER_HF} /> : <HeroBoardDown />}
          </div>
        </Wrap>
      </section>
      <MoneyBand money={money} />
      <AnatomyBand letter={<FamiliesLetter />} />
      <RegisterBand census={read?.census ?? null} stale={read?.stale ?? false} />
    </>
  );
}
