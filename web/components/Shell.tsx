// File: web/components/Shell.tsx
// Page frame: header (mark, the three user tasks, the three proof pages, wallet), the TEAM disclosure banner that sits on
// every route, and the "What this is not" receipt footer.
"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { ConnectButton } from "./WalletProvider";
import { LedgerMark } from "./LedgerLine";
import { REPO_URL } from "@/lib/config";

/** The disclosure on every route. It must describe the stats under it (F-24). */
export const TEAM_BANNER = "TEAM wallets are listed and labelled. Counts are addresses, not people. Live-debt and ever-borrowed counts are labelled as such.";

const TASKS = [
  { href: "/app/borrow", label: "Borrow" },
  { href: "/app/pledge", label: "Back someone" },
  { href: "/app/rescue", label: "Rescue" },
];
const PROOF = [
  { href: "/census", label: "Census" },
  { href: "/proof", label: "Proof" },
  { href: "/demo", label: "Demo" },
];

function NavLink({ href, label, quiet, active }: { href: string; label: string; quiet?: boolean; active: boolean }) {
  const tone = active ? "text-text" : quiet ? "text-faint hover:text-text" : "text-dim hover:text-text";
  return (
    <Link href={href} prefetch={false} aria-current={active ? "page" : undefined}
      className={`group relative inline-flex min-h-11 shrink-0 items-center whitespace-nowrap px-2 text-sm no-underline transition-colors ${tone}`}>
      {label}
      <span aria-hidden="true" className={`absolute inset-x-2 bottom-2 h-1 border-y border-amber transition-opacity ${active ? "opacity-100" : "opacity-0 group-hover:opacity-50"}`} />
    </Link>
  );
}

export function Shell({ children }: { children: ReactNode }) {
  const path = usePathname() ?? "/";
  const isActive = (href: string) => path === href || path.startsWith(`${href}/`) || (href === "/app/rescue" && path.startsWith("/rescue/"));
  return (
    <div className="mx-auto flex min-h-screen max-w-6xl flex-col px-4 sm:px-6">
      <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-10 focus:rounded-md focus:bg-amber focus:px-3 focus:py-2 focus:text-well">Skip to content</a>
      <header className="flex flex-wrap items-center gap-x-6 gap-y-1 border-b border-line py-3">
        <Link href="/" className="mr-auto inline-flex min-h-11 items-center gap-2.5 text-xl font-semibold tracking-tight text-text no-underline hover:text-amber-bright">
          <LedgerMark className="size-8" />
          Kinline
        </Link>
        <div className="order-last flex w-full items-center gap-x-1 sm:order-none sm:w-auto">
          <nav aria-label="Main" className="flex flex-wrap items-center gap-x-1">
            {TASKS.map((n) => <NavLink key={n.href} {...n} active={isActive(n.href)} />)}
            <span aria-hidden="true" className="mx-2 h-5 w-px bg-line" />
            {PROOF.map((n) => <NavLink key={n.href} {...n} quiet active={isActive(n.href)} />)}
          </nav>
        </div>
        <ConnectButton />
      </header>
      <div role="note" className="mt-4 flex items-start gap-3 rounded-md border border-line bg-well px-4 py-2 text-sm text-dim">
        <span className="stamp mt-0.5 shrink-0 text-garnet">TEAM</span>
        <span>{TEAM_BANNER}</span>
      </div>
      <main id="main" tabIndex={-1} className="flex-1 py-10 outline-none sm:py-14">{children}</main>
      <footer className="ground-receipt bleed-x mt-16 pb-10 pt-10">
        {/* Same container and gutter as the header above, so the footer copy starts on the header's left edge. */}
        <div className="mx-auto grid max-w-6xl gap-6 px-4 text-sm text-dim sm:grid-cols-3 sm:px-6">
          <div className="sm:col-span-2">
            <p className="text-lg font-medium text-text">What this is not</p>
            <p className="mt-2 max-w-prose">No liquidation has ever fired on QIELend, and Kinline has not prevented one. Demand today is zero. The keeper is unarmed and presses nothing; anyone can press Rescue. A pledge is a gift once a rescue fires. This is a hackathon build on QIE mainnet, fork-tested, not audited, not insured. There is no QIE ID integration.</p>
          </div>
          <div className="flex flex-col items-start gap-1 sm:items-end sm:justify-end">
            <Link href="/proof" className="inline-flex min-h-11 items-center">Proof and limitations</Link>
            <Link href="/keeper" className="inline-flex min-h-11 items-center">Run the keeper</Link>
            {REPO_URL ? <a href={REPO_URL} className="inline-flex min-h-11 items-center" rel="noopener noreferrer">Source code</a> : null}
          </div>
        </div>
      </footer>
    </div>
  );
}
