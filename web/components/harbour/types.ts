// File: web/components/harbour/types.ts
// THE CONTRACT for the Waterline signature (DESIGN-V2/INTERFACES.md). Every drive page, the landing and the evidence
// room draw loans with these parts. All data comes from existing reads (lib/vault.ts, lib/census.ts, lib/proof.ts,
// components/useRescueState.ts); nothing here fetches. Components are pure render functions of these props.
import type { ReactNode } from "react";

/** Where a float sits. Colour, tilt and ring style are decided by zone, never by the caller. */
export type Zone =
  | "far-above" // hf > FAR_ABOVE: parked on the "far above" shelf, not to scale
  | "safe" // TARGET (1.5) <= hf <= FAR_ABOVE: upright, green
  | "near" // TRIGGER (1.25) <= hf < TARGET: upright, amber
  | "under-line" // 1.0 <= hf < TRIGGER: listing -10 deg, garnet, clearance bracket to the water
  | "underwater" // hf < 1.0: listing -18 deg, half under the water line, garnet, dashed ring
  | "unread"; // no trustworthy reading (price guard refused, or no debt): grey outline, no number

/** The pledge, drawn as the rope from the pier to the float. */
export type RopeState =
  | "none" // empty dashed cleat, faint dotted guide "a pledge would hang here"
  | "pending" // tied on, not yet activated: slack bow
  | "active" // activated: taut, straight
  | "spent" // a rescue spent part: taut and shortened, "left X" beside it
  | "expired" // past expiry: slack and frayed at the float end
  | "released"; // went home: coiled on the pier, no line to the float

/** How the rope hangs (derived from RopeState by ropeTension(); exposed for recorded frames). */
export type RopeTension = "slack" | "taut" | "shortened";

/** The Rescue control on the rope. */
export type HoldState =
  | "lit" // pledge active, under the line, dry run passed: sodium ring with a soft halo
  | "cooldown" // a rescue just happened: grey ring with a sodium arc filled by cooldownFraction
  | "dark"; // nothing to press (healthy, no pledge, or the dry run refused): hairline ring

/** A vertical scale for one drawing. y grows downward (SVG). */
export interface WaterScale {
  /** y of the water (hf 1.0). */
  waterY: number;
  /** px per 1.0 of health, linear from the water up to BREAK_AT (1.6). */
  unit: number;
  /** y of the zig-zag scale-break rule. */
  breakY: number;
  /** y that hf FAR_ABOVE maps to: the top of the compressed band (1.6 to FAR_ABOVE). */
  compressedTopY: number;
  /** y of the "far above" shelf where every hf > FAR_ABOVE rests. */
  shelfY: number;
}

/** One loan on a drawing. Numbers are already read from the chain; strings are already formatted. */
export interface LoanFloat {
  address: string;
  /** Health as a number, or null when unreadable (zone "unread"). */
  hf: number | null;
  /** Formatted dollar debt, for labels and the aria sentence ("0.0597"). */
  debt?: string;
  rope: RopeState;
  /** Formatted pledge amount left ("0.032078"), shown beside a spent or active rope. */
  pledgeLeft?: string;
  hold?: HoldState;
  /** 0..1 of the cooldown elapsed; drawn as a static arc (not animated) so reduced motion stays truthful. */
  cooldownFraction?: number;
  /** TEAM label when the address is ours (lib/team.ts labelFor), else null. */
  team?: string | null;
}

export interface FloatProps {
  hf: number | null;
  /** Centre x in the parent SVG. */
  x: number;
  scale: WaterScale;
  /** board = 30x46 buoy, loan = 48x72 buoy with highlight, mini = 16x24 (money rope, recorded frames). */
  size?: "board" | "loan" | "mini";
  address?: string;
  /** Draw the health number beside the float (board and loan sizes). */
  showValue?: boolean;
  /** Play the one-time settle on mount (landing hero only). */
  settle?: boolean;
  /** Stagger for the settle, in ms (the board orders it lowest float first). */
  delay?: number;
  /** Rule values for the zone (defaults 1.25 and 1.5). */
  trigger?: number;
  target?: number;
  /** Draw the zone marks under the float: guide to the water, clearance tick, reflection, lamp spot. Default true. */
  marks?: boolean;
}

export interface RopeProps {
  state: RopeState;
  /** x of the cleat on the pier and of the float. */
  x: number;
  /** y of the pier cleat. */
  pierY: number;
  /** y of the float's top ring. */
  floatY: number;
  pledgeLeft?: string;
  /** Draw the taut rope in once (pending to active, or on a settling harbour). Reduced motion shows it drawn. */
  draw?: boolean;
  /** Delay for the draw, in ms. */
  delay?: number;
}

export interface HandHoldProps {
  state: HoldState;
  cx: number;
  cy: number;
  /** Ring radius: 31 on the anatomy drawing, 17 in recorded frames. */
  r?: number;
  cooldownFraction?: number;
  /** Write "Rescue" inside the ring (anatomy drawing only). */
  label?: boolean;
}

export interface HarbourProps {
  loans: LoanFloat[];
  /** board = every loan on one harbour (landing, /loans); loan = one loan at full size (/loan/[addr], borrow preview). */
  mode: "board" | "loan";
  /** The one-sentence description read by screen readers (role="img"). Required: the drawing is not decoration. */
  label: string;
  /** Block the reading came from, printed in the caption by the caller. */
  block?: number;
  /** Board only: each float links to its loan page. */
  hrefFor?: (address: string) => string;
  /** Landing only: floats settle once on arrival. */
  settle?: boolean;
  /** Rule values from the vault (readParams); defaults are the deployed 1.25 and 1.5. */
  trigger?: number;
  target?: number;
}

export interface MoneyRopeProps {
  /** Formatted amounts: pledge = repaid + tip + home. Widths are proportional to these values. */
  pledge: string;
  repaid: string;
  tip: string;
  home: string;
  hfBefore: number;
  hfAfter: number;
  label: string;
}

export type TapeKind = "borrowed" | "pledged" | "activated" | "rescued" | "refused" | "repaid" | "released" | "refunded";

export interface TapeEntry {
  block: number;
  kind: TapeKind;
  /** One to three short lines ("Rescued 0.04564", "tip 0.002282", "1.18 to 1.50"). */
  lines: string[];
  stamp?: { text: string; tone: "sodium" | "emerald" | "garnet" };
  tx?: string;
  /** True for entries copied from evidence/proof-txs.json (recorded refusals), so the tape can say so. */
  recorded?: boolean;
  highlight?: boolean;
}

export interface TapeProps {
  entries: TapeEntry[];
  /** "File closed" footer once the loan is repaid and released. */
  closed?: boolean;
  /** Empty-state invitation; default "The first pledge will be written on this line, with its transaction." */
  emptyText?: string;
}

export interface PlateAction {
  label: string;
  href?: string;
  onClick?: () => void;
  disabled?: boolean;
}

export interface ActionPlateProps {
  /** Small line above the sentence: "Today, for this loan". */
  where: string;
  /** The position sentence, the largest type on the page (34 px). Wrap the turn in <em> for the garnet emphasis. */
  sentence: ReactNode;
  detail?: ReactNode;
  /** The one primary action for this state (IA.md state table); omit when the state has none. */
  primary?: PlateAction;
  secondary?: PlateAction;
  /** The Rescue press: lit (primary action is the press), off with its reason, or hidden. */
  rescue: { state: "lit" | "off" | "hidden"; reason?: ReactNode; preview?: ReactNode; onPress?: () => void };
  /** "Checked by rehearsing this exact press on the chain at HH:MM:SS UTC." */
  checked?: ReactNode;
  children?: ReactNode;
}

export interface BackSeatProps {
  /** id target for "#back" links (the WhatsApp link lands here). */
  id?: string;
  /** The form itself: PledgeFlow's logic, restyled by W4. The seat is the frame and the copy. */
  children: ReactNode;
}
