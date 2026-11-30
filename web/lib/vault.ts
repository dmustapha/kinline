// File: web/lib/vault.ts
// Proof of what this reads on mainnet: PROOF.md and https://kinline-eta.vercel.app/proof (every transaction, recompute commands).
// Typed reads of KinVault and QIELend for the pages. Read-only (eth_call). A missing vault address yields `null`, never a number.
import { type Address } from "viem";
import { kinVaultAbi, qTokenAbi } from "@shared/kinvault-abi";
import { publicClient, OFFICIAL } from "./chain";
import { KIN_VAULT } from "./config";
import { copyFor, explainError, type FriendlyError } from "./errors";
import { feedAgeWords, formatHealth, formatUsdc, healthFigure } from "./format";

export interface Preview {
  hf: bigint;
  debt: bigint;
  repaid: bigint;
  tip: bigint;
  allowed: boolean;
  /** False when previewRescue returned its sentinel (hf 0 with debt): the price guard refused or there is no QIE collateral (F-2, C-4). */
  priceOk: boolean;
}

export interface PledgeView {
  backer: Address;
  amount: bigint;
  expiry: number;
  lastRescue: number;
  active: boolean;
}

export interface RecordView {
  rescued: number;
  released: number;
  repaid: bigint;
}

export type PledgeState = "none" | "pending" | "active" | "expired";

export function requireVault(): Address {
  if (!KIN_VAULT) throw new Error("KinVault is not deployed yet (NEXT_PUBLIC_KIN_VAULT_ADDRESS is unset)");
  return KIN_VAULT;
}

export async function readPreview(borrower: Address): Promise<Preview> {
  const [hf, debt, repaid, tip, allowed] = await publicClient.readContract({
    address: requireVault(),
    abi: kinVaultAbi,
    functionName: "previewRescue",
    args: [borrower],
  });
  return { hf, debt, repaid, tip, allowed, priceOk: !(hf === 0n && debt > 0n) };
}

export async function readPledge(borrower: Address): Promise<PledgeView> {
  const [backer, amount, expiry, lastRescue, active] = await publicClient.readContract({
    address: requireVault(),
    abi: kinVaultAbi,
    functionName: "pledges",
    args: [borrower],
  });
  return { backer, amount, expiry: Number(expiry), lastRescue: Number(lastRescue), active };
}

export async function readRecord(borrower: Address): Promise<RecordView> {
  const [rescued, released, repaid] = await publicClient.readContract({
    address: requireVault(),
    abi: kinVaultAbi,
    functionName: "records",
    args: [borrower],
  });
  return { rescued, released, repaid };
}

export async function readCap(borrower: Address): Promise<bigint> {
  return publicClient.readContract({ address: requireVault(), abi: kinVaultAbi, functionName: "pledgeCap", args: [borrower] });
}

export async function readDebt(borrower: Address): Promise<bigint> {
  return publicClient.readContract({ address: OFFICIAL.qQUSDC, abi: qTokenAbi, functionName: "borrowBalanceStored", args: [borrower] });
}

export function pledgeState(p: PledgeView, nowSeconds: number): PledgeState {
  if (p.amount === 0n) return "none";
  if (p.expiry <= nowSeconds) return "expired";
  return p.active ? "active" : "pending";
}

export type EndAction = "release" | "refund" | "wait" | "none";

/** Which end-of-pledge control a page may show. Release needs an ACTIVE pledge with no debt (release() reverts NotActive on a pending one). */
export function endAction(p: PledgeView, nowSeconds: number, noDebt: boolean): EndAction {
  const st = pledgeState(p, nowSeconds);
  if (st === "active") return noDebt ? "release" : "none";
  if (st === "pending") return "wait";
  if (st === "expired") return p.active && !noDebt ? "none" : "refund";
  return "none";
}

export interface VaultParams { triggerHf: bigint; targetHf: bigint; cooldown: bigint; tipBps: bigint; minPledge?: bigint }

/** The public immutables the page prints, read from the vault so the copy cannot drift from the contract. */
export async function readParams(): Promise<VaultParams> {
  const address = requireVault();
  const read = (functionName: "triggerHf" | "targetHf" | "cooldown" | "tipBps" | "minPledge") => publicClient.readContract({ address, abi: kinVaultAbi, functionName });
  const [triggerHf, targetHf, cooldown, tipBps, minPledge] = await Promise.all([read("triggerHf"), read("targetHf"), read("cooldown"), read("tipBps"), read("minPledge")]);
  return { triggerHf, targetHf, cooldown, tipBps, minPledge };
}

let paramsOnce: Promise<VaultParams> | null = null;

/** The immutables never change, so one read per page load is enough. A failed read is retried next time. */
export function readParamsOnce(): Promise<VaultParams> {
  paramsOnce ??= readParams().catch((err: unknown) => { paramsOnce = null; throw err; });
  return paramsOnce;
}

export function describeParams(v: VaultParams): { trigger: string; target: string; cooldown: string; tip: string } {
  const hf = (x: bigint) => (Number(x) / 1e18).toFixed(2).replace(/0$/, "");
  const mins = Number(v.cooldown) / 60;
  return { trigger: hf(v.triggerHf), target: hf(v.targetHf), cooldown: mins >= 60 && mins % 60 === 0 ? `${mins / 60} hour${mins === 60 ? "" : "s"}` : `${mins} minutes`, tip: `${Number(v.tipBps) / 100} percent` };
}

/** The rule numbers error copy prints, from the vault when read (F-18). */
export function copyRules(v: VaultParams | null): { minPledge?: string; trigger?: string } {
  if (!v) return {};
  return { trigger: describeParams(v).trigger, ...(v.minPledge !== undefined ? { minPledge: formatUsdc(v.minPledge) } : {}) };
}

// ---- Health reading (F-2, F-7, C-4, C-6) ----

const MAX_UINT256 = 2n ** 256n - 1n;
const ONE = 10n ** 18n;
const DEFAULT_TRIGGER = 1_250_000_000_000_000_000n;

/** What a health value means for display. "unreadable" is the hf-0-with-debt sentinel, never a real health of 0. */
export type HealthReading =
  | { kind: "no-loan" }
  | { kind: "unreadable" }
  | { kind: "below-one" | "below-line" | "above-line"; value: number };

export function healthReading(hf: bigint, debt: bigint, triggerHf: bigint = DEFAULT_TRIGGER): HealthReading {
  if (debt === 0n || hf === MAX_UINT256) return { kind: "no-loan" };
  if (hf === 0n) return { kind: "unreadable" };
  const value = Number(hf) / 1e18;
  if (hf < ONE) return { kind: "below-one", value };
  return { kind: hf < triggerHf ? "below-line" : "above-line", value };
}

/** guardedPrice() as a page needs it: accepted (with feed age), refused by the guard, or not answered at all. */
export type GuardView = { kind: "ok"; feedAge: number; disagree: boolean } | { kind: "refused"; reason: FriendlyError } | { kind: "unknown" };

export async function readGuard(): Promise<GuardView> {
  try {
    const [, , , feedAge, disagree] = await publicClient.readContract({ address: requireVault(), abi: kinVaultAbi, functionName: "guardedPrice" });
    return { kind: "ok", feedAge: Number(feedAge), disagree };
  } catch (err) {
    return guardFailure(explainError(err));
  }
}

/** A decoded guard revert means the guard refused; a network failure means we simply do not know yet. */
export function guardFailure(reason: FriendlyError): GuardView {
  return reason.name === "Network" || reason.name === "Unknown" ? { kind: "unknown" } : { kind: "refused", reason };
}

export const UNREADABLE_COPY = {
  "price-refused": "The price check is refusing right now (the old feed and the pool do not agree closely enough), so health is not shown and a rescue is not possible. Nothing was spent.",
  "no-collateral": "This loan has no QIE collateral in QIELend, so Kinline cannot read its health and a rescue is not possible. Nothing was spent.",
  unknown: "Health is not shown: either the price check is refusing right now or this loan has no QIE collateral in QIELend. A rescue is not possible either way. Nothing was spent.",
} as const;

/** Which sentence explains an unreadable health: the guard says whether the price check refused. */
export function unreadableCause(guard: GuardView | null): keyof typeof UNREADABLE_COPY {
  if (guard?.kind === "refused") return "price-refused";
  return guard?.kind === "ok" ? "no-collateral" : "unknown";
}

/** The stale-feed line shown where Rescue is pressed (F-19). Null when the guard was not read. */
export function feedSentence(guard: GuardView | null): string | null {
  if (!guard || guard.kind === "unknown") return null;
  if (guard.kind === "refused") return `The price check refuses right now: ${guard.reason.body}`;
  const age = `The QIE/USD feed is ${feedAgeWords(guard.feedAge)} old`;
  return guard.disagree ? `${age} and the pool disagrees; the vault uses the lower of the two.` : `${age}; the pool agrees, so the vault accepts it.`;
}

// ---- Refusal wording that depends on the pledge (F-9) ----

/** NotActive covers three different pledges; the pledge read says which one this is. */
export function reasonFor(pledge: PledgeView | null, reason: FriendlyError | null, nowSeconds: number): FriendlyError | null {
  if (!reason || reason.name !== "NotActive" || !pledge) return reason;
  const st = pledgeState(pledge, nowSeconds);
  if (st === "none") return { ...reason, title: "No pledge", body: "There is no pledge for this address right now, so there is nothing for a rescue to spend." };
  if (st === "pending") return { ...reason, title: "Pledge waiting", body: "The pledge is waiting for activation. It turns active once QIELend reports a loan for this address." };
  if (st === "expired") return { ...reason, title: "Pledge expired", body: "The pledge has expired. It can be refunded to the backer." };
  return reason;
}

// ---- Pledge pre-check before any wallet prompt (F-10) ----

export interface PledgeCheckInput { cap: bigint; minPledge: bigint; pledge: PledgeView }

/** The three refusals the vault would give a QUSDC pledge, checked before the approve is signed. Null means go ahead. */
export function precheckPledge(input: PledgeCheckInput, raw: bigint, account: string | null): { name: string; title: string; body: string } | null {
  const { cap, minPledge, pledge } = input;
  const other = pledge.amount > 0n && account !== null && pledge.backer.toLowerCase() !== account.toLowerCase();
  if (other) return { name: "WrongBacker", ...copyFor("WrongBacker", undefined) };
  if (raw < minPledge) return { name: "BelowMin", ...copyFor("BelowMin", undefined, { minPledge: formatUsdc(minPledge) }) };
  if (pledge.amount + raw > cap) return { name: "OverCap", ...copyFor("OverCap", [cap]) };
  return null;
}

/** The demo's step 5 sentence, only when a rescue is allowed; the target comes from the vault (F-3). */
export function previewSentence(preview: Preview | null, params: VaultParams | null): string | null {
  if (!preview || !preview.allowed || !preview.priceOk) return null;
  const target = params ? describeParams(params).target : "the target";
  return `Repay about ${formatUsdc(preview.repaid)} QUSDC, health ${formatHealth(preview.hf)} to about ${target}, tip ${formatUsdc(preview.tip)}.`;
}

/** The short health cell for a summary table: a number, "no loan", or which of the two unreadable cases this is. */
export function healthCell(preview: Preview | null, guard: GuardView | null): string {
  if (!preview) return "n/a";
  const r = healthReading(preview.hf, preview.debt);
  if (r.kind === "no-loan") return "no loan";
  if (r.kind !== "unreadable") return healthFigure(r.value);
  const cause = unreadableCause(guard);
  if (cause === "price-refused") return "not shown: the price check is refusing right now";
  return cause === "no-collateral" ? "not shown: no QIE collateral in QIELend" : "not shown right now";
}
