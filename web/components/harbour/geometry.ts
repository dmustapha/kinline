// File: web/components/harbour/geometry.ts
// The waterline scale map and state derivations (DESIGN-V2/DESIGN.md "Scale map"). Pure functions, no React.
// Everything a harbour drawing decides (where a float sits, how it is painted, how a rope hangs, what a screen reader
// hears) is decided here, so it can be unit-tested (web/test/harbour-*.test.ts) and every drawing stays deterministic.
import type { PledgeState } from "@/lib/vault";
import type { HoldState, LoanFloat, RopeState, RopeTension, WaterScale, Zone } from "./types";

export const TRIGGER = 1.25;
export const TARGET = 1.5;
/** Linear up to here; above it the scale is compressed and a break rule is drawn. */
export const BREAK_AT = 1.6;
/** Above this a float rests on the "far above" shelf, not to scale. */
export const FAR_ABOVE = 3;

/** Landing hero and /loans board: viewBox 0 0 780 560 (concept-1-landing.html). Water 470, line 380, target 290. */
export const BOARD_SCALE: WaterScale = { waterY: 470, unit: 360, breakY: 188, compressedTopY: 196, shelfY: 133 };
/** One loan at full size: viewBox 0 166 760 584 (concept-1-flow.html). Water 500, line 400, target 300. */
export const LOAN_SCALE: WaterScale = { waterY: 500, unit: 400, breakY: 210, compressedTopY: 220, shelfY: 190 };

/** y for a health value on a scale. Linear to 1.6, compressed 1.6 to 3, shelf above 3, clamped 0.25 under water. */
export function yFor(hf: number, s: WaterScale): number {
  const breakHfY = s.waterY - (BREAK_AT - 1) * s.unit;
  if (hf > FAR_ABOVE) return s.shelfY;
  if (hf > BREAK_AT) return breakHfY - ((hf - BREAK_AT) / (FAR_ABOVE - BREAK_AT)) * (breakHfY - s.compressedTopY);
  return s.waterY - (Math.max(hf, 0.75) - 1) * s.unit;
}

export function zoneFor(hf: number | null, trigger = TRIGGER, target = TARGET): Zone {
  if (hf === null || !Number.isFinite(hf) || hf <= 0) return "unread";
  if (hf < 1) return "underwater";
  if (hf < trigger) return "under-line";
  if (hf < target) return "near";
  if (hf <= FAR_ABOVE) return "safe";
  return "far-above";
}

/** Tilt in degrees by zone (negative lists toward the water). */
export const TILT: Record<Zone, number> = { "far-above": 0, safe: 0, near: 0, "under-line": -10, underwater: -18, unread: 0 };

export type FloatSize = "board" | "loan" | "mini";

/** Buoy body per size: rect, white band, top ring, value font, gap from centre to the value text. */
export const BODY = {
  board: { x: -15, y: -23, w: 30, h: 46, band: [-5, 8], ring: [-30, 4.6], value: 20, gap: 28, spot: 78 },
  loan: { x: -24, y: -36, w: 48, h: 72, band: [-7, 12], ring: [-46, 7], value: 40, gap: 44, spot: 120 },
  mini: { x: -8, y: -12, w: 16, h: 24, band: [-3, 5], ring: [-16, 2.6], value: 15, gap: 14, spot: 34 },
} as const;

/**
 * Centre y of a float. Above the water it is yFor. Under the water the buoy cannot sink out of sight: it settles with
 * its centre between the water (hf just under 1.0, half submerged) and a quarter-body lower (hf 0.75 or below).
 * An unread loan hangs at a fixed, honest "somewhere" a quarter unit above the water, drawn as a dashed outline.
 */
export function floatY(hf: number | null, s: WaterScale, size: FloatSize = "board"): number {
  if (hf === null || !Number.isFinite(hf) || hf <= 0) return s.waterY - 0.25 * s.unit;
  if (hf >= 1) return yFor(hf, s);
  const depth = (1 - Math.max(hf, 0.75)) / 0.25; // 0 at the water, 1 at 0.75
  return s.waterY + depth * (BODY[size].h / 4);
}

/** Top of the float's ring, where a rope ties on. */
export function floatTopY(hf: number | null, s: WaterScale, size: FloatSize = "board"): number {
  const b = BODY[size];
  return floatY(hf, s, size) + b.ring[0] - b.ring[1];
}

/** The value printed beside a board float: bigger the closer it is to trouble (24 under the line, 17 on the shelf). */
export function valueSize(zone: Zone, size: FloatSize): number {
  if (size !== "board") return BODY[size].value;
  if (zone === "under-line" || zone === "underwater") return 24;
  if (zone === "near") return 20;
  if (zone === "safe") return 19;
  return 17;
}

/** How a health number is printed on a float: two decimals near the water, one decimal from 10 up (40.2, 461.7). */
export function hfText(hf: number): string {
  return hf >= 10 ? hf.toFixed(1) : hf.toFixed(2);
}

/** x of each float on the board: left to right in ascending health, x = 100 + i * 460 / (n - 1). */
export function boardXs(n: number): number[] {
  if (n <= 0) return [];
  if (n === 1) return [100];
  return Array.from({ length: n }, (_, i) => 100 + (i * 460) / (n - 1));
}

/** Sort loans for the board: lowest health first, unread loans last. Stable on address for equal health. */
export function boardOrder<T extends Pick<LoanFloat, "hf" | "address">>(loans: T[]): T[] {
  return [...loans].sort((a, b) => (a.hf ?? Infinity) - (b.hf ?? Infinity) || a.address.localeCompare(b.address));
}

export function ropeTension(state: RopeState): RopeTension | null {
  if (state === "pending" || state === "expired") return "slack";
  if (state === "active") return "taut";
  if (state === "spent") return "shortened";
  return null;
}

/** A rope is tied (filled cleat, a line to the float) unless there is none or it went home. */
export function ropeTied(state: RopeState): boolean {
  return state !== "none" && state !== "released";
}

/** Map the vault's pledge state (lib/vault.ts pledgeState) plus the record to a rope. */
export function ropeFor(state: PledgeState, opts: { rescuedBefore?: boolean; released?: boolean } = {}): RopeState {
  if (opts.released) return "released";
  if (state === "active") return opts.rescuedBefore ? "spent" : "active";
  return state;
}

/** The hand-hold from the rescue reading (useRescueState): lit only when the dry run of the exact press passed. */
export function holdFor(input: { dryOk: boolean | null; cooldownSecondsLeft: number }): HoldState {
  if (input.cooldownSecondsLeft > 0) return "cooldown";
  return input.dryOk ? "lit" : "dark";
}

/** Fraction of the cooldown elapsed, 0..1, for the static arc. */
export function cooldownFraction(secondsLeft: number, cooldownSeconds: number): number {
  if (cooldownSeconds <= 0 || secondsLeft <= 0) return 1;
  return Math.min(1, Math.max(0, 1 - secondsLeft / cooldownSeconds));
}

/** Strand widths for the money rope: proportional to the pledge on a body of `max` px, never thinner than 2. */
export function strandWidths(p: { pledge: string; repaid: string; tip: string; home: string }, max = 22) {
  const whole = Math.max(Number(p.pledge) || 0, 1e-12);
  const w = (part: string) => Math.max(2, ((Number(part) || 0) / whole) * max);
  return { repaid: w(p.repaid), tip: w(p.tip), home: w(p.home) };
}

const short = (a: string) => `${a.slice(0, 6)}...${a.slice(-4)}`;

const ZONE_WORDS: Record<Zone, string> = {
  "far-above": "far above the water",
  safe: "above the 1.5 target",
  near: "between the rescue line and the target",
  "under-line": "under the 1.25 rescue line",
  underwater: "under the water, where anyone may liquidate it",
  unread: "with no trustworthy reading right now",
};

const ROPE_WORDS: Record<RopeState, string> = {
  none: "no backer has tied on",
  pending: "a pledge is tied on and waiting to activate",
  active: "a pledge is tied on and active",
  spent: "a pledge was partly spent by a rescue",
  expired: "the pledge has expired",
  released: "the pledge went home to the backer",
};

/** One plain sentence for one loan, for aria labels and the /skin captions. */
export function describeLoan(l: LoanFloat, trigger = TRIGGER, target = TARGET): string {
  const zone = zoneFor(l.hf, trigger, target);
  const who = l.team ? `${l.team} ${short(l.address)}` : short(l.address);
  const hf = l.hf === null ? "" : ` at ${hfText(l.hf)}`;
  const hold = l.hold === "lit" ? ", and anyone can press Rescue now" : l.hold === "cooldown" ? ", and a rescue just happened" : "";
  return `Loan ${who}${hf} sits ${ZONE_WORDS[zone]}; ${ROPE_WORDS[l.rope]}${hold}.`;
}

/** One plain sentence for a whole board: how many loans, how many under the line, how many backed. */
export function describeBoard(loans: LoanFloat[], trigger = TRIGGER, target = TARGET): string {
  const n = loans.length;
  if (n === 0) return "No open loans on QIELend right now.";
  const under = loans.filter((l) => ["under-line", "underwater"].includes(zoneFor(l.hf, trigger, target))).length;
  const backed = loans.filter((l) => ropeTied(l.rope)).length;
  const plural = (k: number, one: string, many: string) => `${k} ${k === 1 ? one : many}`;
  const underText = under === 0 ? "none is under the rescue line" : `${under} ${under === 1 ? "is" : "are"} under the rescue line`;
  const backedText = backed === 0 ? "none has a backer" : `${backed} ${backed === 1 ? "has" : "have"} a backer`;
  return `${plural(n, "open loan", "open loans")} drawn as floats at their real health: ${underText}, and ${backedText}.`;
}
