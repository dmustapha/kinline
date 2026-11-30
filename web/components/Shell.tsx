// File: web/components/Shell.tsx
// Page frame (Waterline v2): the bar (mark, the three things a person can do, the two proof doors, wallet), the TEAM strip
// that sits on every route, and the "What this is not" footer. Routes in BLEED own their full-width bands (each band
// centres its content with <Wrap>); every other route still gets the v1 contained column until it is migrated.
"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { ConnectButton } from "./WalletProvider";
import { KinlineMark } from "./Mark";
import { REPO_URL } from "@/lib/config";

/** The disclosure on every route. It must describe the stats under it (F-24). */
export const TEAM_BANNER = "TEAM wallets are listed and labelled. Counts are addresses, not people. Live-debt and ever-borrowed counts are labelled as such.";

/** Route prefixes that render edge to edge (their bands carry their own grounds). Add "/" when the v2 landing lands. */
export const BLEED = ["/loans", "/loan/", "/evidence", "/tour"];

interface NavItem { href: string; label: string; match: string[] }
const DO: NavItem[] = [
  { href: "/loans", label: "Loans near the line", match: ["/loans", "/loan/", "/app/rescue", "/rescue/"] },
  { href: "/app/borrow", label: "Borrow", match: ["/app/borrow", "/borrow"] },
  { href: "/loans?filter=backable", label: "Back someone", match: ["/app/pledge", "/back/"] },
];
const CHECK: NavItem[] = [
  { href: "/evidence", label: "Evidence", match: ["/evidence", "/census", "/proof", "/status-truth"] },
  { href: "/tour", label: "Two-minute tour", match: ["/tour", "/demo"] },
];

const matches = (path: string, prefix: string) => path === prefix || path.startsWith(prefix.endsWith("/") ? prefix : `${prefix}/`);

function NavLink({ item, path }: { item: NavItem; path: string }) {
  const active = item.match.some((m) => matches(path, m));
  return (
    <Link href={item.href} prefetch={false} aria-current={active ? "page" : undefined}
      className={`group relative inline-flex min-h-11 shrink-0 items-center whitespace-nowrap text-sm no-underline transition-colors duration-tap ${active ? "text-text" : "text-dim hover:text-text"}`}>
      {item.label}
      <span aria-hidden="true" className={`absolute inset-x-0 bottom-1.5 h-0.5 rounded-full bg-sodium transition-opacity duration-tap ${active ? "opacity-100" : "opacity-0 group-hover:opacity-40"}`} />
    </Link>
  );
}

/** The content width of the Waterline grid: 1296 px max, 24 px gutters (16 px on phones). */
export function Wrap({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <div className={`mx-auto w-full max-w-page px-4 sm:px-6 ${className}`}>{children}</div>;
}

function Bar({ path }: { path: string }) {
  return (
    <header className="relative z-10 border-b border-line">
      <Wrap className="flex flex-wrap items-center gap-x-10 gap-y-0 py-3 lg:h-18 lg:flex-nowrap lg:py-0">
        <Link href="/" className="mr-auto inline-flex min-h-11 items-center gap-2.5 text-xl font-bold tracking-tight text-text no-underline hover:text-text lg:mr-0">
          <KinlineMark className="size-6.5" />
          Kinline
        </Link>
        <nav aria-label="Main" className="order-last flex w-full items-center gap-x-6 overflow-x-auto lg:order-none lg:w-auto lg:gap-x-7 lg:overflow-visible">
          {DO.map((n) => <NavLink key={n.href} item={n} path={path} />)}
          <span aria-hidden="true" className="h-5 w-px shrink-0 bg-line-strong" />
          {CHECK.map((n) => <NavLink key={n.href} item={n} path={path} />)}
        </nav>
        <span aria-hidden="true" className="hidden flex-1 lg:block" />
        <ConnectButton />
      </Wrap>
      <Wrap>
        <div role="note" className="flex min-h-10 items-start gap-3 py-2 text-sm text-dim sm:items-center">
          <span className="tag-team mt-0.5 shrink-0 sm:mt-0">TEAM</span>
          <span>{TEAM_BANNER}</span>
        </div>
      </Wrap>
    </header>
  );
}

function Footer() {
  return (
    <footer className="ground-footer mt-24 pb-16 pt-14">
      <Wrap className="grid gap-10 md:grid-cols-12">
        <div className="md:col-span-7">
          <h2 className="text-lg font-semibold tracking-tight text-text">What this is not</h2>
          <p className="mt-2.5 max-w-prose text-sm text-dim">No liquidation has ever fired on QIELend, and Kinline has not prevented one. Demand today is zero. The keeper is unarmed and presses nothing; anyone can press Rescue. A pledge is a gift once a rescue fires. This is a hackathon build on QIE mainnet, fork-tested, not audited, not insured. There is no QIE ID integration.</p>
        </div>
        <nav aria-label="Footer" className="flex flex-col items-start gap-1 md:col-span-5 md:items-end">
          <Link href="/evidence" prefetch={false} className="inline-flex min-h-11 items-center no-underline">Evidence and limitations</Link>
          <Link href="/tour" prefetch={false} className="inline-flex min-h-11 items-center no-underline">Two-minute tour</Link>
          <Link href="/keeper" prefetch={false} className="inline-flex min-h-11 items-center no-underline">Run the keeper</Link>
          {REPO_URL ? <a href={REPO_URL} className="inline-flex min-h-11 items-center no-underline" rel="noopener noreferrer">Source code</a> : null}
        </nav>
      </Wrap>
    </footer>
  );
}

export function Shell({ children }: { children: ReactNode }) {
  const path = usePathname() ?? "/";
  const bleed = path === "/" || BLEED.some((b) => matches(path, b));
  return (
    <div className="flex min-h-screen flex-col">
      <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-20 focus:rounded-full focus:bg-sodium focus:px-4 focus:py-2 focus:text-on-sodium">Skip to content</a>
      <Bar path={path} />
      <main id="main" tabIndex={-1} className="flex-1 outline-none">
        {bleed ? children : <Wrap className="py-10 sm:py-14">{children}</Wrap>}
      </main>
      <Footer />
    </div>
  );
}
