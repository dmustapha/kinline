// File: web/components/loan/Sides.tsx
// The loan page's two sides (proposals-v2/concept-3-flow.html): the borrower's side on the left (the position sentence,
// the one primary action), the Rescue press in the gutter (lit, or off with its plain reason and the rehearsal line), and
// the backer's side on the right (the backer seat in place at #back, or who holds the other end). Layout only: what each
// state shows comes from plateFor (LoanPage.tsx) and loanState.ts.
import Link from "next/link";
import type { ReactNode } from "react";
import type { ActionPlateProps, PlateAction } from "@/components/harbour";
import { Who } from "@/components/Who";
import { formatUsdc } from "@/lib/format";
import type { PledgeState, PledgeView } from "@/lib/vault";

function Act({ a, primary }: { a: PlateAction; primary: boolean }) {
  const cls = `btn btn-lg ${primary ? "btn-primary" : "btn-ghost"}`;
  if (a.href) return <Link href={a.href} className={`${cls} no-underline`}>{a.label}</Link>;
  return <button type="button" className={cls} disabled={a.disabled} onClick={a.onClick}>{a.label}</button>;
}

type Plate = Omit<ActionPlateProps, "checked" | "children">;

export function BorrowerSide({ plate, children }: { plate: Plate; children?: ReactNode }) {
  return (
    <section aria-labelledby="loan-sentence" className="lg:px-8 lg:text-right">
      <h2 className="text-xl text-sodium">This loan, today</h2>
      <h1 id="loan-sentence" className="plate-sentence mt-2.5 text-2xl text-text lg:ml-auto">{plate.sentence}</h1>
      {plate.detail ? <div className="mt-3.5 max-w-prose text-base text-dim lg:ml-auto">{plate.detail}</div> : null}
      {plate.primary || plate.secondary ? (
        <div className="mt-6 flex flex-wrap gap-3 lg:justify-end">
          {plate.primary ? <Act a={plate.primary} primary /> : null}
          {plate.secondary ? <Act a={plate.secondary} primary={false} /> : null}
        </div>
      ) : null}
      {children}
    </section>
  );
}

export function RescueGutter({ rescue, checked }: { rescue: Plate["rescue"]; checked?: ReactNode }) {
  if (rescue.state === "hidden") return <div aria-hidden="true" className="hidden lg:block" />;
  return (
    <section aria-label="Rescue" className="flex flex-col items-center pt-2 text-center lg:pt-10">
      {rescue.state === "lit" ? (
        <button type="button" onClick={rescue.onPress} className="btn btn-primary inline-flex size-24 items-center justify-center rounded-full p-0 text-base">Press Rescue</button>
      ) : (
        <span role="button" aria-disabled="true" className="knot-off inline-flex size-24 items-center justify-center rounded-full text-sm font-semibold text-faint">Press Rescue</span>
      )}
      {rescue.preview ? <p className="mt-3 text-sm text-text">{rescue.preview}</p> : null}
      {rescue.reason ? <p className="mt-3 text-sm text-dim">{rescue.reason}</p> : null}
      {checked ? <p className="mt-3 text-xs text-faint">{checked}</p> : null}
    </section>
  );
}

/** The backer seat in place: the frame and the promise; the form inside is BackSeatForm (its logic untouched). */
export function BackerSeat({ children }: { children: ReactNode }) {
  return (
    <section id="back" aria-labelledby="back-title" className="card-cream scroll-mt-8 p-7 sm:p-8">
      <h2 id="back-title" className="text-xl text-cream">Hold the other end</h2>
      <p className="mt-2 text-base text-dim">Put aside a gift that can only repay this one loan. If a rescue spends some of it, that part is gone. The rest comes back to you after the loan is repaid, or once the pledge expires. It earns nothing.</p>
      <div className="mt-6">{children}</div>
    </section>
  );
}

const HELD: Record<PledgeState, string> = {
  none: "Nobody holds the other end.",
  pending: "A backer has tied on. The pledge waits until it is activated.",
  active: "A backer holds the other end.",
  expired: "The backer's pledge has expired.",
};

export function BackerHeld({ pledge, pstate }: { pledge: PledgeView; pstate: PledgeState }) {
  return (
    <section id="back" aria-labelledby="back-title" className="card-cream scroll-mt-8 p-7 sm:p-8">
      <h2 id="back-title" className="text-xl text-cream">The backer&apos;s end</h2>
      <p className="mt-2 text-base text-text">{HELD[pstate]}</p>
      {pledge.amount > 0n ? (
        <p className="mt-3 text-base text-dim"><Who address={pledge.backer} /> has <span className="num text-text">{formatUsdc(pledge.amount)}</span> dollars tied to this loan. A pledge can only repay this loan; whatever is not spent goes home to the backer.</p>
      ) : null}
      <p className="mt-4 text-sm text-faint">Only this backer can add to it. Another backer can tie on once this pledge has gone home.</p>
    </section>
  );
}
