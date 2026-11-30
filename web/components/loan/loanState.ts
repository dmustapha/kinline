// File: web/components/loan/loanState.ts
// The loan page state machine (IA.md "The loan page state machine"): one chain reading in, one state out, each with
// exactly one primary action (or none). Pure, no React, so every branch is tested in test/loan-state.test.ts.
import { cooldownSentence, formatHealth, formatUsdc, healthFigure } from "@/lib/format";
import {
  UNREADABLE_COPY, describeParams, endAction, healthReading, pledgeState, unreadableCause,
  type GuardView, type PledgeState, type PledgeView, type Preview, type RecordView, type VaultParams,
} from "@/lib/vault";
import type { FriendlyError } from "@/lib/errors";

export type LoanStateKey =
  | "no-loan" // no debt and no pledge
  | "unbacked-above" // loan, no pledge, at or above the line
  | "unbacked-under" // loan, no pledge, under the line (or under the water)
  | "pending" // pledge tied on, waiting for activation
  | "watch" // pledge active, above the line, nothing to press
  | "armed" // pledge active, under the line, the dry run of the exact press passed
  | "refused" // pledge active, under the line, the chain refuses the press (its reason is shown)
  | "cooldown" // a rescue happened less than the cooldown ago
  | "healthy-after" // a rescue lifted it; above the line now
  | "release" // loan repaid, pledge active: release it to the backer
  | "refund" // pledge expired: refund it to the backer
  | "expired-open" // pledge expired while the loan is still open (a rescue may still spend it until refunded)
  | "unreadable"; // the price check refuses, or there is no QIE collateral

export interface LoanReading {
  preview: Preview;
  pledge: PledgeView;
  record: RecordView;
  params: VaultParams | null;
  guard: GuardView | null;
  dry: { ok: boolean; reason: FriendlyError | null } | null;
  nowSeconds: number;
}

/** The trigger as a number (1.25 unless the vault says otherwise). */
export function triggerOf(params: VaultParams | null): number {
  return params ? Number(params.triggerHf) / 1e18 : 1.25;
}

export function targetOf(params: VaultParams | null): number {
  return params ? Number(params.targetHf) / 1e18 : 1.5;
}

/** Seconds of cooldown left after the last rescue (0 when none or elapsed). */
export function cooldownLeft(pledge: PledgeView, params: VaultParams | null, nowSeconds: number): number {
  if (!params || pledge.lastRescue === 0) return 0;
  return Math.max(0, pledge.lastRescue + Number(params.cooldown) - nowSeconds);
}

function activeState(r: LoanReading, under: boolean): LoanStateKey {
  if (cooldownLeft(r.pledge, r.params, r.nowSeconds) > 0) return "cooldown";
  if (!under) return r.pledge.lastRescue > 0 ? "healthy-after" : "watch";
  return r.preview.allowed && r.dry?.ok === true ? "armed" : "refused";
}

export function loanStateFor(r: LoanReading): LoanStateKey {
  const noDebt = r.preview.debt === 0n;
  const pstate = pledgeState(r.pledge, r.nowSeconds);
  const end = endAction(r.pledge, r.nowSeconds, noDebt);
  if (end === "release") return "release";
  if (end === "refund") return "refund";
  if (pstate === "expired") return "expired-open";
  if (pstate === "pending") return "pending";
  const reading = healthReading(r.preview.hf, r.preview.debt, r.params?.triggerHf);
  if (reading.kind === "no-loan") return "no-loan";
  if (reading.kind === "unreadable") return "unreadable";
  const under = reading.kind !== "above-line";
  if (pstate === "active") return activeState(r, under);
  return under ? "unbacked-under" : "unbacked-above";
}

/** The health number as the page prints it, or null when there is no trustworthy one. */
export function healthValue(preview: Preview, params: VaultParams | null): number | null {
  const reading = healthReading(preview.hf, preview.debt, params?.triggerHf);
  return "value" in reading ? reading.value : null;
}

/** Copy for a state. `sentence` is the largest type on the page; `turn` is the half set in garnet (an <em>). */
export interface LoanCopy {
  lead: string;
  turn?: string;
  detail: string;
}

function aboveWater(hf: number): string {
  return healthFigure(Math.max(0, hf - 1));
}

function unbackedUnderCopy(hf: number, trigger: string, target: string): LoanCopy {
  if (hf < 1) return { lead: "Under the water at 1.0,", turn: "and nobody has backed it.", detail: `QIELend lets anyone liquidate it now. A pledge tied on here would let anyone lift it back to ${target}.` };
  return {
    lead: `Under the ${trigger} rescue line,`,
    turn: "and nobody has backed it.",
    detail: `It is ${aboveWater(hf)} above the water. If it falls below 1.0, any stranger can liquidate it on QIELend. A pledge tied on here would let anyone lift it back to ${target}.`,
  };
}

/** One copy block per state. Refusal and cooldown wording is the chain's own (lib/errors.ts), never rewritten here. */
export function copyFor(key: LoanStateKey, r: LoanReading): LoanCopy {
  const hf = healthValue(r.preview, r.params) ?? 0;
  const trigger = r.params ? describeParams(r.params).trigger : "1.25";
  const target = r.params ? describeParams(r.params).target : "1.5";
  const left = formatUsdc(r.pledge.amount);
  switch (key) {
    case "no-loan":
      return { lead: "This address has no loan on QIELend right now.", detail: r.record.released > 0 ? "Its last pledge went home to the backer. If it borrows again, a new backer can tie on." : "There is nothing to rescue. A pledge made now waits for this address to borrow." };
    case "unbacked-above":
      return { lead: `Above the ${trigger} rescue line,`, turn: "and nobody has backed it yet.", detail: `It is ${healthFigure(hf)} today. A backer's pledge would wait beside it, and is only spent if it dips under ${trigger}.` };
    case "unbacked-under":
      return unbackedUnderCopy(hf, trigger, target);
    case "pending":
      return { lead: "A pledge is tied on,", turn: "and it is not active yet.", detail: r.preview.debt > 0n ? "It turns active once someone presses Activate. QIELend already reports a loan here, so anyone can press it." : "It turns active once QIELend reports a loan for this address. The borrower can decline it, and it goes back to the backer if it expires." };
    case "watch":
      return { lead: `Above the ${trigger} rescue line,`, turn: "with a backer's pledge tied on.", detail: `Nothing to press today. If it dips under ${trigger}, anyone can press Rescue and spend just enough of the ${left} pledge to lift it to ${target}.` };
    case "armed":
      return { lead: `Under the ${trigger} rescue line,`, turn: "and a pledge is ready to lift it.", detail: "Anyone can press Rescue. The vault spends only what the loan needs, and QIELend must answer yes or the whole press is undone." };
    case "refused":
      return { lead: `Under the ${trigger} rescue line,`, turn: "but the chain refuses a rescue right now.", detail: r.dry?.reason?.body ?? "A rescue is not available for this address right now." };
    case "cooldown":
      return { lead: cooldownSentence(cooldownLeft(r.pledge, r.params, r.nowSeconds)), detail: `Health is ${healthFigure(hf)} now. The vault allows one rescue per ${r.params ? describeParams(r.params).cooldown : "hour"} for each loan.` };
    case "healthy-after":
      return { lead: `This loan is healthy (${formatHealth(r.preview.hf)}). A rescue is only allowed below ${trigger}.`, detail: `The pledge has ${left} left. It stays tied on until the loan is repaid or the pledge expires.` };
    case "release":
      return { lead: "The loan is repaid.", turn: "What is left of the pledge can go home.", detail: "Whatever was not spent goes home to your backer. Anyone can press Release." };
    case "refund":
      return { lead: "The pledge has expired.", turn: "It can go back to the backer.", detail: "Anyone can press Refund. The whole remaining pledge goes back to the address that gave it." };
    case "expired-open":
      return { lead: "The pledge has expired", turn: "while the loan is still open.", detail: "It can be refunded to the backer once the loan is repaid. Until it is refunded, a rescue can still spend it." };
    case "unreadable":
      return { lead: "Health is not shown right now.", detail: UNREADABLE_COPY[unreadableCause(r.guard)] };
  }
}

/** The words for a pledge state on the stamp row. */
export const PLEDGE_WORDS: Record<PledgeState, string> = { none: "No backer", pending: "Pledge waiting", active: "Backed", expired: "Pledge expired" };

export function recordWords(rescued: number | bigint, released: number | bigint): string {
  const times = (n: number | bigint) => (Number(n) === 0 ? "never" : Number(n) === 1 ? "once" : `${n} times`);
  return `rescued ${times(rescued)}, released ${times(released)}`;
}

/** The plain reason the Rescue press is off, by state. Null when it is lit or hidden. */
export function rescueOffReason(key: LoanStateKey, r: LoanReading): string | null {
  if (key === "unbacked-under" || key === "unbacked-above") return "A rescue needs a pledge to spend. Nobody has backed this loan.";
  if (key === "pending") return "A rescue needs an active pledge. This one is still waiting.";
  if (key === "watch") return `A rescue is only allowed below ${r.params ? describeParams(r.params).trigger : "1.25"}.`;
  if (key === "refused") return r.dry?.reason?.title ? `${r.dry.reason.title}. Nothing was spent.` : null;
  if (key === "cooldown") return cooldownSentence(cooldownLeft(r.pledge, r.params, r.nowSeconds));
  return null;
}
