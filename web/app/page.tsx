// File: web/app/page.tsx
// Landing. First visit shows real state with no wallet: the one-line rule, the honest premise, the census strip, one CTA.
import Link from "next/link";
import { CensusStrip } from "@/components/CensusStrip";
import { Card, LinkButton, Notice } from "@/components/ui";
import { getCensus } from "@/lib/census";
import { ARMED_BORROWER, TRIGGER_HF } from "@/lib/config";
import { claimValue, CLAIMS } from "@/lib/claims";
import { formatAge } from "@/lib/format";

/** The rescue band drawn as a picture: health climbs back from the 1.25 line to the 1.5 target. Decorative, not data. */
function HealthLineArt() {
  return (
    <svg aria-hidden="true" viewBox="0 0 600 220" className="pointer-events-none absolute right-0 top-2 hidden h-36 w-[18rem] opacity-50 lg:block">
      <line x1="0" y1="150" x2="600" y2="150" stroke="currentColor" strokeDasharray="4 6" className="text-garnet" strokeOpacity="0.7" />
      <line x1="0" y1="60" x2="600" y2="60" stroke="currentColor" strokeDasharray="4 6" className="text-emerald" strokeOpacity="0.7" />
      <path d="M0 190 C 90 186, 150 176, 230 160 S 330 148, 370 146 L 372 70 C 430 62, 520 60, 600 58" fill="none" stroke="currentColor" strokeWidth="2.5" className="text-amber" />
      <text x="8" y="144" className="fill-dim" fontSize="12">1.25 rescue line</text>
      <text x="8" y="54" className="fill-dim" fontSize="12">1.5 target</text>
    </svg>
  );
}

export const revalidate = 60;

async function loadCensus() {
  try {
    return await getCensus();
  } catch {
    return null;
  }
}

export default async function Landing() {
  const result = await loadCensus();
  const cta = ARMED_BORROWER ? `/rescue/${ARMED_BORROWER}` : "/app/rescue";
  return (
    <div className="space-y-8">
      <section className="relative">
        <HealthLineArt />
        <h1 className="relative max-w-2xl font-serif text-4xl leading-tight text-text sm:text-5xl">A bound backer's pledge can repay your QIELend loan, and only that, when the loan nears the line and anyone presses Rescue.</h1>
        <p className="mt-4 max-w-2xl text-dim">
          No liquidation has fired on QIELend yet. Once a loan crosses the line, any stranger can trigger one. The price behind every loan is about {formatAge(Number(claimValue("feed-age")))} old
          (read at block {CLAIMS.block}).
        </p>
        <div className="mt-6 flex flex-wrap gap-3">
          <LinkButton href={cta}>Press Rescue on a live position</LinkButton>
          <LinkButton href="/app/borrow" variant="ghost">Borrow against QIE</LinkButton>
          <LinkButton href="/app/pledge" variant="ghost">Back someone</LinkButton>
        </div>
        <p className="mt-3 text-xs text-dim">New to QIE? <Link href="/proof#add-chain">Add QIE Mainnet to your wallet</Link> first.</p>
      </section>
      {result ? <CensusStrip census={result.census} stale={result.stale} /> : <Notice tone="warn" title="Census unavailable">The explorer did not answer. The numbers on the <a href="/proof">proof page</a> are a stamped snapshot you can recompute.</Notice>}
      <section className="grid gap-4 sm:grid-cols-3">
        <Card><p className="font-serif text-lg text-text">1. Borrow</p><p className="mt-2 text-sm text-dim">Hold QIE, want dollars, do not want to sell. The page caps the loan with room to spare and shows the price where it turns dangerous.</p></Card>
        <Card><p className="font-serif text-lg text-text">2. A backer pledges</p><p className="mt-2 text-sm text-dim">One backer, bound to your address, locks a small pledge: a gift that can repay your loan and nothing else. Whatever is not spent returns to them.</p></Card>
        <Card><p className="font-serif text-lg text-text">3. Anyone presses Rescue</p><p className="mt-2 text-sm text-dim">When health drops under {TRIGGER_HF} and a pledge is active, any wallet can press one button. QIELend must answer yes or the whole thing is undone.</p></Card>
      </section>
      <Card id="families-abroad">
        <p className="font-serif text-lg text-text">For families spread across borders</p>
        <p className="mt-2 text-sm text-dim">
          Someone abroad who would otherwise send money for a loan payment could pledge here instead. The borrower keeps their QIE, whatever the pledge does not spend returns
          to the backer, and it can only ever repay that one loan. This is the mechanism as designed; no outside backer has used it yet.
        </p>
        <p className="mt-3 text-xs text-dim" role="note">
          <strong className="text-text">Proposal, not built:</strong> a protocol or treasury could fund pledges for new borrowers. Nothing like that exists today, and no such backer is claimed.
        </p>
      </Card>
    </div>
  );
}
