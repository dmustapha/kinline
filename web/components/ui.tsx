// File: web/components/ui.tsx
// The Kinline kit: small presentational primitives over the one theme source (app/globals.css). Planes follow the depth
// law (ground, sheet, well, plate); stamps are square-cornered recorded states; verdict hues mean data, never chrome.
import Link from "next/link";
import type { ButtonHTMLAttributes, ReactNode } from "react";
import { explorerAddress, explorerTx } from "@/lib/chain";
import { shortAddress, shortHash } from "@/lib/format";

export type Tone = "neutral" | "good" | "bad" | "warn" | "info";

const TONES: Record<Tone, string> = {
  neutral: "text-dim",
  good: "text-emerald",
  bad: "text-garnet",
  warn: "text-amber",
  info: "text-sapphire",
};

const SLIP_RULE: Record<Tone, string> = {
  neutral: "border-l-line-strong",
  good: "border-l-emerald",
  bad: "border-l-garnet",
  warn: "border-l-amber",
  info: "border-l-sapphire",
};

type Plane = "sheet" | "plate" | "well";
const PLANES: Record<Plane, string> = { sheet: "sheet", plate: "plate", well: "well" };

export function Card({ children, className = "", id, plane = "sheet" }: { children: ReactNode; className?: string; id?: string; plane?: Plane }) {
  return <section id={id} className={`${PLANES[plane]} p-5 sm:p-7 ${className}`}>{children}</section>;
}

/** A section title inside a sheet: prose face, quiet, with the settled double rule under it. */
export function SheetTitle({ children, aside }: { children: ReactNode; aside?: ReactNode }) {
  return (
    <div className="mb-4">
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <h2 className="text-xl font-medium text-text">{children}</h2>
        {aside ? <div className="text-xs text-faint">{aside}</div> : null}
      </div>
      <div aria-hidden="true" className="ledger-divider mt-3" />
    </div>
  );
}

/** Page head for every inner route: title, one plain lede, the ledger divider. */
export function PageHead({ title, lede, children, compact = false }: { title: ReactNode; lede?: ReactNode; children?: ReactNode; compact?: boolean }) {
  return (
    <header className="mb-8">
      <h1 className={`${compact ? "text-2xl" : "text-3xl"} font-medium text-text`}>{title}</h1>
      {lede ? <p className="mt-3 max-w-prose text-base text-dim">{lede}</p> : null}
      {children}
      <div aria-hidden="true" className="ledger-divider mt-6" />
    </header>
  );
}

export function Pill({ tone = "neutral", children }: { tone?: Tone; children: ReactNode }) {
  return <span className={`stamp ${TONES[tone]}`}>{children}</span>;
}

export function Notice({ tone = "neutral", title, children }: { tone?: Tone; title?: string; children: ReactNode }) {
  return (
    <div role={tone === "bad" ? "alert" : "status"} className={`well border-l-2 px-4 py-3 text-sm ${SLIP_RULE[tone]}`}>
      {title ? <p className={`font-semibold ${TONES[tone]}`}>{title}</p> : null}
      <div className={title ? "mt-1 text-dim" : "text-text"}>{children}</div>
    </div>
  );
}

export function Button({ variant = "primary", className = "", ...rest }: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: "primary" | "ghost" }) {
  return <button {...rest} className={`btn ${variant === "primary" ? "btn-primary" : "btn-ghost"} ${className}`} />;
}

export function LinkButton({ href, children, variant = "primary" }: { href: string; children: ReactNode; variant?: "primary" | "ghost" }) {
  return <Link href={href} className={`btn ${variant === "primary" ? "btn-primary" : "btn-ghost"}`}>{children}</Link>;
}

/** A ledger line: label, dotted leader, figure. Replaces the stat-tile grid (no giant numerals). */
export function Stat({ label, value, hint }: { label: string; value: ReactNode; hint?: string }) {
  return (
    <div className="py-2">
      <div className="flex items-baseline gap-3">
        <span className="text-base text-text">{label}</span>
        <span aria-hidden="true" className="leader" />
        <span className="font-mono text-lg tabular-nums text-text">{value}</span>
      </div>
      {hint ? <p className="text-xs text-faint">{hint}</p> : null}
    </div>
  );
}

export function Details({ summary, children }: { summary: string; children: ReactNode }) {
  return (
    <details className="mt-3 text-sm">
      <summary>{summary}</summary>
      <div className="mt-1 border-l border-line pl-4 text-dim">{children}</div>
    </details>
  );
}

export function TxLink({ hash }: { hash: string }) {
  return <a href={explorerTx(hash)} target="_blank" rel="noreferrer" className="inline-flex min-h-11 items-center break-all font-mono text-xs">{shortHash(hash)}</a>;
}

export function AddressLink({ address, label }: { address: string; label?: string }) {
  return <a href={explorerAddress(address)} target="_blank" rel="noreferrer" className="inline-flex min-h-11 items-center break-all font-mono text-xs">{label ?? shortAddress(address)}</a>;
}

/** Loading: lines being inked across the slip. */
export function Skeleton({ lines = 3 }: { lines?: number }) {
  const widths = ["w-11/12", "w-3/4", "w-7/12", "w-5/12", "w-1/3", "w-1/4"];
  return (
    <div role="status" aria-busy="true" aria-label="Loading" className="space-y-3 py-1">
      {Array.from({ length: lines }, (_, i) => <div key={i} className={`skeleton-line ${widths[i % widths.length]}`} />)}
    </div>
  );
}

export function Field({ label, hint, children }: { label: string; hint?: string; children: ReactNode }) {
  return (
    <label className="block">
      <span className="text-base font-medium text-text">{label}</span>
      {hint ? <span className="ml-2 text-xs text-faint">{hint}</span> : null}
      <div className="mt-2">{children}</div>
    </label>
  );
}

export const inputClass = "field";
