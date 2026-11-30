// File: web/components/landing/MoneyBand.tsx
// Band 2, "Where the pledge went": the one real rescue as a rope that splits three ways. Text 4 columns, the rope on a
// lifted card 8 columns, over deck planks. Figures from the Rescued and Released logs; labelled TEAM throughout.
import { MoneyRope } from "@/components/harbour";
import { TeamTag } from "@/components/ui";
import { explorerTx } from "@/lib/chain";
import { shortHash } from "@/lib/format";
import { teamLabel } from "@/lib/team";
import { Wrap } from "@/components/Shell";
import type { RescueMoney } from "./data";

export function MoneyBand({ money }: { money: RescueMoney | null }) {
  return (
    <section aria-labelledby="money-title" className="ground-deck py-28 lg:py-32">
      <Wrap className="relative grid items-start gap-12 lg:grid-cols-12 lg:gap-14">
        <div className="lg:col-span-4">
          <h2 id="money-title" className="text-3xl font-semibold tracking-head text-text">Where the pledge went, the one time it was used.</h2>
          {money ? (
            <>
              <p className="mt-5 max-w-prose text-base text-dim">A backer put aside <strong className="font-medium text-text">{money.pledge} dollars</strong> for one loan. When it dipped to {money.hfBefore.toFixed(2)}, a press repaid just enough to lift it to {money.hfAfter.toFixed(2)}, paid the presser a small tip, and the rest went home once the loan was repaid.</p>
              <p className="mt-4 max-w-prose text-base text-dim">The borrower, the backer and the presser were <strong className="font-medium text-text">all our own wallets, labelled TEAM</strong>. It proves the call works against real QIELend. It does not show anyone outside using it.</p>
            </>
          ) : (
            <p className="mt-5 max-w-prose text-base text-dim">The record of the rescue could not be read just now. The transaction list on the evidence page is the committed copy.</p>
          )}
        </div>
        {money ? (
          <figure className="plate relative rounded-xl px-6 pb-6 pt-8 sm:px-9 lg:col-span-8">
            <MoneyRope pledge={money.pledge} repaid={money.repaid} tip={money.tip} home={money.home} hfBefore={money.hfBefore} hfAfter={money.hfAfter}
              label={`A ${money.pledge} pledge splits into ${money.repaid} repaid into the loan, a ${money.tip} tip to whoever pressed, and ${money.home} returned to the backer. Health went from ${money.hfBefore.toFixed(2)} to ${money.hfAfter.toFixed(2)}.`} />
            <figcaption className="mt-5 flex flex-wrap items-center gap-x-7 gap-y-1 border-t border-dashed border-line-strong pt-4 text-sm text-dim">
              <span>Rescued at block <span className="num text-text">{money.block.toLocaleString("en-US")}</span></span>
              <span className="inline-flex items-center gap-2">Pressed by <TeamTag />{(teamLabel(money.caller) ?? "").replace(/^TEAM /, "")}</span>
              <a href={explorerTx(money.tx)} target="_blank" rel="noreferrer" className="inline-flex min-h-11 items-center no-underline">See the transaction {shortHash(money.tx)}</a>
            </figcaption>
          </figure>
        ) : null}
      </Wrap>
    </section>
  );
}
