// File: web/components/Shell.tsx
// Page frame: header, the TEAM disclosure banner that sits on every route, footer limitations.
import Link from "next/link";
import type { ReactNode } from "react";
import { ConnectButton } from "./WalletProvider";

/** The disclosure on every route. It must describe the stats under it (F-24). */
export const TEAM_BANNER = "TEAM wallets are listed and labelled. Counts are addresses, not people. Live-debt and ever-borrowed counts are labelled as such.";

const NAV = [
  { href: "/app/borrow", label: "Borrow" },
  { href: "/app/pledge", label: "Back someone" },
  { href: "/app/rescue", label: "Rescue" },
  { href: "/census", label: "Census" },
  { href: "/proof", label: "Proof" },
  { href: "/demo", label: "Demo" },
];

export function Shell({ children }: { children: ReactNode }) {
  return (
    <div className="mx-auto flex min-h-screen max-w-5xl flex-col px-4 sm:px-6">
      <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:rounded focus:bg-amber focus:px-3 focus:py-2 focus:text-ink">Skip to content</a>
      <header className="flex flex-wrap items-center justify-between gap-3 py-4">
        <Link href="/" className="font-serif text-2xl text-text no-underline hover:text-amber">Kinline</Link>
        <ConnectButton />
        <nav aria-label="Main" className="flex w-full flex-wrap gap-x-4 text-sm">
          {NAV.map((n) => <Link key={n.href} href={n.href} className="inline-flex min-h-11 items-center text-dim no-underline hover:text-amber">{n.label}</Link>)}
        </nav>
      </header>
      <div role="note" className="rounded-lg border border-garnet/60 bg-raised px-4 py-2 text-sm text-text">
        {TEAM_BANNER}
      </div>
      <main id="main" className="flex-1 py-8">{children}</main>
      <footer className="border-t border-line py-6 text-xs text-dim">
        <p className="font-semibold text-text">What this is not</p>
        <p className="mt-1">No liquidation has ever fired on QIELend, and Kinline has not prevented one. Demand today is zero. The keeper is run by the team through Dec 5. A pledge is a gift once a rescue fires. This is a hackathon build on QIE mainnet, fork-tested, not audited, not insured. There is no QIE ID integration.</p>
        <p className="mt-2"><Link href="/proof">Proof and limitations</Link> / <Link href="/keeper">Run the keeper</Link></p>
      </footer>
    </div>
  );
}
