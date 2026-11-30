// File: web/components/harbour/geometry.ts
// The waterline scale map and state derivations (DESIGN-V2/DESIGN.md "Scale map"). Pure functions, no React.
import type { PledgeState } from "@/lib/vault";
import type { HoldState, RopeState, RopeTension, WaterScale, Zone } from "./types";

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

export function ropeTension(state: RopeState): RopeTension | null {
  if (state === "pending" || state === "expired") return "slack";
  if (state === "active") return "taut";
  if (state === "spent") return "shortened";
  return null;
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
