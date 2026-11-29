// File: web/components/ui.tsx
// Small presentational primitives. Warm editorial dark: neutral black, amber accent, muted jewel verdicts.
import Link from "next/link";
import type { ButtonHTMLAttributes, ReactNode } from "react";
import { explorerAddress, explorerTx } from "@/lib/chain";
import { shortAddress, shortHash } from "@/lib/format";

export type Tone = "neutral" | "good" | "bad" | "warn" | "info";

const TONES: Record<Tone, string> = {
  neutral: "border-line text-dim",
  good: "border-emerald/50 text-emerald",
  bad: "border-garnet/60 text-garnet",
  warn: "border-amber/60 text-amber",
  info: "border-sapphire/50 text-sapphire",
};

export function Card({ children, className = "", id }: { children: ReactNode; className?: string; id?: string }) {
  return <section id={id} className={`rounded-xl border border-line bg-linear-to-b from-raised/70 to-panel p-5 shadow-[inset_0_1px_0_rgb(239_235_227/0.05)] sm:p-6 ${className}`}>{children}</section>;
}

export function Pill({ tone = "neutral", children }: { tone?: Tone; children: ReactNode }) {
  return <span className={`inline-block rounded-full border px-2.5 py-0.5 text-xs font-medium ${TONES[tone]}`}>{children}</span>;
}

export function Notice({ tone = "neutral", title, children }: { tone?: Tone; title?: string; children: ReactNode }) {
  return (
    <div role={tone === "bad" ? "alert" : "status"} className={`rounded-lg border bg-raised px-4 py-3 text-sm ${TONES[tone]}`}>
      {title ? <p className="font-semibold text-text">{title}</p> : null}
      <div className={title ? "mt-1 text-dim" : "text-text"}>{children}</div>
    </div>
  );
}

export function Button({ variant = "primary", className = "", ...rest }: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: "primary" | "ghost" }) {
  const base = "inline-flex min-h-11 items-center justify-center rounded-lg px-4 py-2 text-sm font-semibold transition disabled:cursor-not-allowed disabled:opacity-40";
  const look = variant === "primary" ? "bg-amber text-ink hover:bg-[#ffc766]" : "border border-line text-text hover:border-amber hover:text-amber";
  return <button {...rest} className={`${base} ${look} ${className}`} />;
}

export function LinkButton({ href, children, variant = "primary" }: { href: string; children: ReactNode; variant?: "primary" | "ghost" }) {
  const base = "inline-flex min-h-11 items-center justify-center rounded-lg px-4 py-2 text-sm font-semibold no-underline transition";
  const look = variant === "primary" ? "bg-amber text-ink hover:bg-[#ffc766] hover:text-ink" : "border border-line text-text hover:border-amber hover:text-amber";
  return <Link href={href} className={`${base} ${look}`}>{children}</Link>;
}

export function Stat({ label, value, hint }: { label: string; value: ReactNode; hint?: string }) {
  return (
    <div>
      <p className="text-xs uppercase tracking-wide text-dim">{label}</p>
      <p className="mt-1 font-serif text-3xl text-text">{value}</p>
      {hint ? <p className="mt-1 text-xs text-dim">{hint}</p> : null}
    </div>
  );
}

export function Details({ summary, children }: { summary: string; children: ReactNode }) {
  return (
    <details className="mt-3 text-sm">
      <summary>{summary}</summary>
      <div className="mt-2 text-dim">{children}</div>
    </details>
  );
}

export function TxLink({ hash }: { hash: string }) {
  return <a href={explorerTx(hash)} target="_blank" rel="noreferrer" className="break-all font-mono text-xs">{shortHash(hash)}</a>;
}

export function AddressLink({ address, label }: { address: string; label?: string }) {
  return <a href={explorerAddress(address)} target="_blank" rel="noreferrer" className="break-all font-mono text-xs">{label ?? shortAddress(address)}</a>;
}

export function Skeleton({ lines = 3 }: { lines?: number }) {
  return (
    <div role="status" aria-busy="true" aria-label="Loading" className="space-y-2">
      {Array.from({ length: lines }, (_, i) => (
        <div key={i} className="h-4 animate-pulse rounded bg-raised" style={{ width: `${90 - i * 15}%` }} />
      ))}
    </div>
  );
}

export function Field({ label, hint, children }: { label: string; hint?: string; children: ReactNode }) {
  return (
    <label className="block">
      <span className="text-sm font-medium text-text">{label}</span>
      {hint ? <span className="ml-2 text-xs text-dim">{hint}</span> : null}
      <div className="mt-1">{children}</div>
    </label>
  );
}

export const inputClass = "w-full min-h-11 rounded-lg border border-line bg-ink px-3 py-2 font-mono text-sm text-text";
