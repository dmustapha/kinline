// File: web/lib/format.ts
// Pure display helpers. No I/O.
import { formatUnits } from "viem";

export function formatUsdc(raw: bigint, maxDecimals = 4): string {
  return trimDecimals(formatUnits(raw, 6), maxDecimals);
}

export function formatQie(raw: bigint, maxDecimals = 4): string {
  return trimDecimals(formatUnits(raw, 18), maxDecimals);
}

const MAX_UINT256 = 2n ** 256n - 1n;
/** Pledge amounts are stored as uint128 on chain; nothing anyone can type above this is a real amount. */
const MAX_UINT128 = 2n ** 128n - 1n;

/** Health factors are 1e18-scaled on chain. The vault reports uint256 max for a borrower with no loan. */
export function formatHealth(raw: bigint): string {
  if (raw === MAX_UINT256) return "no loan";
  return trimDecimals(formatUnits(raw, 18), 2);
}

/** A health number cut (never rounded) to two decimals, so 1.2496 reads 1.24 beside "under the 1.25 line", like formatHealth. */
export function healthFigure(v: number): string {
  return (Math.floor(v * 100 + 1e-9) / 100).toFixed(2);
}

export function healthNumber(raw: bigint): number {
  return Number(formatUnits(raw, 18));
}

function trimDecimals(value: string, maxDecimals: number): string {
  const [whole = "0", frac = ""] = value.split(".");
  const cut = frac.slice(0, maxDecimals).replace(/0+$/, "");
  return cut.length > 0 ? `${whole}.${cut}` : whole;
}

export function shortAddress(address: string): string {
  return address.length > 12 ? `${address.slice(0, 6)}\u2026${address.slice(-4)}` : address;
}

export function shortHash(hash: string): string {
  return hash.length > 16 ? `${hash.slice(0, 10)}\u2026${hash.slice(-6)}` : hash;
}

export function formatAge(seconds: number): string {
  if (seconds < 90) return `${Math.round(seconds)} seconds`;
  if (seconds < 5400) return `${Math.round(seconds / 60)} minutes`;
  if (seconds < 172800) return `${(seconds / 3600).toFixed(1)} hours`;
  return `${(seconds / 86400).toFixed(1)} days`;
}

export function formatDate(unixSeconds: number): string {
  return new Date(unixSeconds * 1000).toISOString().replace("T", " ").slice(0, 16) + " UTC";
}

/** Parses a decimal string such as "0.05" into raw units. Returns null for anything that is not a plain non-negative decimal. */
export function parseUnitsSafe(text: string, decimals: number): bigint | null {
  const clean = text.trim();
  if (!/^\d*\.?\d*$/.test(clean) || clean === "" || clean === ".") return null;
  const [whole = "0", frac = ""] = clean.split(".");
  if (frac.length > decimals) return null;
  return BigInt(whole === "" ? "0" : whole) * 10n ** BigInt(decimals) + BigInt(frac.padEnd(decimals, "0") || "0");
}

/** The plain sentence for a second press inside the cooldown (PD-6). `secondsLeft` is lastRescue + cooldown - now. */
export function cooldownSentence(secondsLeft: number): string {
  if (!Number.isFinite(secondsLeft) || secondsLeft <= 0) return "A rescue just happened. Try again in a moment.";
  const minutes = Math.ceil(secondsLeft / 60);
  return `A rescue just happened. Try again in ${minutes <= 1 ? "about a minute" : `${minutes} minutes`}.`;
}

export type AmountCheck = { ok: true; raw: bigint } | { ok: false; message: string };

/** One validator for every typed amount (F-11, F-15): empty, not a plain decimal, too many decimals, or zero. */
export function validateAmount(text: string, decimals: number): AmountCheck {
  const clean = text.trim();
  if (clean === "") return { ok: false, message: "Type an amount." };
  if (!/^\d*\.?\d*$/.test(clean) || clean === ".") return { ok: false, message: "That is not a number. Type a plain amount such as 0.10." };
  const raw = parseUnitsSafe(clean, decimals);
  if (raw === null) return { ok: false, message: `Use at most ${decimals} digits after the point.` };
  if (raw === 0n) return { ok: false, message: "Type an amount above zero." };
  // A 78-digit amount is a plain decimal but no chain value can hold it; refuse it here instead of failing in the encoder (stress ST-FE-1).
  if (raw > MAX_UINT128) return { ok: false, message: "That amount is far too large." };
  return { ok: true, raw };
}

/** Feed age in plain words, in days once it is a day or more (the stale-feed line on the rescue screens). */
export function feedAgeWords(seconds: number): string {
  return seconds >= 86400 ? `${(seconds / 86400).toFixed(1)} days` : formatAge(seconds);
}
