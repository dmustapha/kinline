// File: web/components/ui.tsx
// The Kinline kit (Waterline v2): small presentational primitives over the one theme source (app/globals.css). Planes
// follow the elevation doctrine (ground, sheet, plate lifted, well recessed); stamps are recorded states; verdict hues mean
// data, never chrome. Every existing export keeps its v1 signature; new primitives are additive.
import Link from "next/link";
import type { ButtonHTMLAttributes, ReactNode } from "react";
import { explorerAddress, explorerTx } from "@/lib/chain";
import { shortAddress, shortHash } from "@/lib/format";

export type Tone = "neutral" | "good" | "bad" | "warn" | "info";

const TONES: Record<Tone, string> = {
  neutral: "text-dim",
  good: "text-emerald",
  bad: "text-garnet",
  warn: "text-sodium",
  info: "text-sapphire",
};

const SLIP_RULE: Record<Tone, string> = {
  neutral: "border-l-line-strong",
  good: "border-l-emerald",
  bad: "border-l-garnet",
  warn: "border-l-sodium",
  info: "border-l-sapphire",
};

export type Plane = "sheet" | "plate" | "well";
const PLANES: Record<Plane, string> = { sheet: "sheet", plate: "plate", well: "well" };

/** A surface on a plane. `plate` is the lifted action surface (one per view), `sheet` the quiet card, `well` recessed facts. */
export function Card({ children, className = "", id, plane = "sheet" }: { children: ReactNode; className?: string; id?: string; plane?: Plane }) {
  return <section id={id} className={`${PLANES[plane]} p-6 sm:p-9 ${className}`}>{children}</section>;
}

/** A section title inside a card: 24 px, with a hairline under it. */
export function SheetTitle({ children, aside }: { children: ReactNode; aside?: ReactNode }) {
  return (
    <div className="mb-5">
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <h2 className="text-xl font-semibold text-text">{children}</h2>
        {aside ? <div className="text-xs text-faint">{aside}</div> : null}
      </div>
      <div aria-hidden="true" className="ledger-divider mt-3" />
    </div>
  );
}

/** Page head for inner routes: one title, one plain lede. */
export function PageHead({ title, lede, children, compact = false }: { title: ReactNode; lede?: ReactNode; children?: ReactNode; compact?: boolean }) {
  return (
    <header className="mb-10">
      <h1 className={`${compact ? "text-2xl" : "text-3xl"} font-semibold text-text`}>{title}</h1>
      {lede ? <p className="mt-3.5 max-w-prose text-base text-dim">{lede}</p> : null}
      {children}
    </header>
  );
}

/** A small recorded-state stamp in a tone colour. */
export function Pill({ tone = "neutral", children }: { tone?: Tone; children: ReactNode }) {
  return <span className={`stamp ${TONES[tone]}`}>{children}</span>;
}

/** The TEAM tag. Put it before any wallet we own. */
export function TeamTag({ children = "TEAM" }: { children?: ReactNode }) {
  return <span className="tag-team">{children}</span>;
}

/** A rounded state chip (loan page stamp row). `bad` gives the garnet edge ("No backer"). */
export function Chip({ tone = "neutral", children }: { tone?: Tone; children: ReactNode }) {
  const edge = tone === "bad" ? "border-garnet text-garnet" : tone === "good" ? "border-emerald text-emerald" : "";
  return <span className={`chip ${edge}`}>{children}</span>;
}

export function Notice({ tone = "neutral", title, children }: { tone?: Tone; title?: string; children: ReactNode }) {
  return (
    <div role={tone === "bad" ? "alert" : "status"} className={`well border-l-2 px-4 py-3 text-sm ${SLIP_RULE[tone]}`}>
      {title ? <p className={`font-semibold ${TONES[tone]}`}>{title}</p> : null}
      <div className={title ? "mt-1 text-dim" : "text-text"}>{children}</div>
    </div>
  );
}

export type ButtonVariant = "primary" | "ghost" | "off";
export type ButtonSize = "md" | "lg";
const VARIANT: Record<ButtonVariant, string> = { primary: "btn-primary", ghost: "btn-ghost", off: "btn-off" };
const btnClass = (variant: ButtonVariant, size: ButtonSize) => `btn ${VARIANT[variant]} ${size === "lg" ? "btn-lg" : ""}`;

/** Buttons are pills. One `primary` per view; `off` is a control that is unavailable for a reason stated beside it. */
export function Button({ variant = "primary", size = "md", className = "", ...rest }: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: ButtonVariant; size?: ButtonSize }) {
  return <button {...rest} className={`${btnClass(variant, size)} ${className}`} />;
}

export function LinkButton({ href, children, variant = "primary", size = "md" }: { href: string; children: ReactNode; variant?: ButtonVariant; size?: ButtonSize }) {
  return <Link href={href} className={btnClass(variant, size)}>{children}</Link>;
}

/** A disabled control with its reason directly under it (Rescue when there is nothing to spend). */
export function OffWithReason({ label, reason }: { label: string; reason: ReactNode }) {
  return (
    <div>
      <span role="button" aria-disabled="true" className="btn btn-off btn-lg">{label}</span>
      <p className="mt-3 text-base text-text">{reason}</p>
    </div>
  );
}

/** A ledger line: label, dotted leader, figure. */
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

/** Facts in a recessed well, set as a row of term and value cells (loan page facts strip). */
export function Facts({ items }: { items: { term: string; value: ReactNode }[] }) {
  return (
    <dl className="well grid divide-y divide-line sm:grid-flow-col sm:auto-cols-fr sm:divide-x sm:divide-y-0">
      {items.map((f) => (
        <div key={f.term} className="px-5 py-4">
          <dt className="text-xs text-faint">{f.term}</dt>
          <dd className="mt-1 text-base text-text">{f.value}</dd>
        </div>
      ))}
    </dl>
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

/** Loading: lines filling in. */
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
      <span className="text-sm text-faint">{label}</span>
      {hint ? <span className="ml-2 text-xs text-faint">{hint}</span> : null}
      <div className="mt-1.5">{children}</div>
    </label>
  );
}

export const inputClass = "field";
/** The 60 px amount input (backer seat, borrow). */
export const inputLargeClass = "field field-lg";
