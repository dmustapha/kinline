// File: web/components/harbour/BackSeat.tsx
// The backer seat (borrowed from Concept 3): the pledge panel opens in place on the loan page, under the borrower's
// situation, on the deck-plank ground. The form inside keeps PledgeFlow's logic; this is the frame and the promise.
import type { BackSeatProps } from "./types";

export function BackSeat({ id = "back", children }: BackSeatProps) {
  return (
    <section id={id} aria-labelledby={`${id}-title`} className="ground-deck mt-24 scroll-mt-8 border-y border-line py-18">
      <div className="relative mx-auto grid w-full max-w-page gap-14 px-4 sm:px-6 lg:grid-cols-12">
        <div className="lg:col-span-5">
          <h2 id={`${id}-title`} className="text-3xl text-text">Back this loan</h2>
          <p className="mt-3.5 max-w-prose text-dim">Your pledge waits beside this one loan. If it dips under 1.25, anyone can press Rescue and spend just enough of it to lift the loan to 1.5. Whatever is not spent comes back to you after the loan is repaid, or once the pledge expires.</p>
          <p className="mt-3.5 max-w-prose text-dim">It is a gift. It earns nothing, and it can only ever repay this loan.</p>
        </div>
        <div className="plate p-8 sm:p-9 lg:col-span-7">{children}</div>
      </div>
    </section>
  );
}
