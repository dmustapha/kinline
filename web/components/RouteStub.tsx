// File: web/components/RouteStub.tsx
// Holding page for a v2 route that is being built: says plainly where the same job is done today, so the nav never
// dead-ends. Replaced route by route (DESIGN-V2/INTERFACES.md).
import Link from "next/link";
import type { ReactNode } from "react";
import { Wrap } from "./Shell";

export function RouteStub({ title, lede, links, children }: { title: string; lede: string; links: { href: string; label: string }[]; children?: ReactNode }) {
  return (
    <div className="ground-drive">
      <Wrap className="py-16 sm:py-24">
        <h1 className="max-w-3xl text-display text-text">{title}</h1>
        <p className="mt-6 max-w-prose text-lg text-dim">{lede}</p>
        <div className="mt-9 flex flex-wrap gap-3">
          {links.map((l, i) => <Link key={l.href} href={l.href} className={`btn btn-lg ${i === 0 ? "btn-primary" : "btn-ghost"}`}>{l.label}</Link>)}
        </div>
        {children}
      </Wrap>
    </div>
  );
}
