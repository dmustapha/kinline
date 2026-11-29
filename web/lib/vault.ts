// File: web/lib/vault.ts
// Typed reads of KinVault and QIELend for the pages. Read-only (eth_call). A missing vault address yields `null`, never a number.
import { type Address } from "viem";
import { kinVaultAbi, qTokenAbi } from "@shared/kinvault-abi";
import { publicClient, OFFICIAL } from "./chain";
import { KIN_VAULT } from "./config";

export interface Preview {
  hf: bigint;
  debt: bigint;
  repaid: bigint;
  tip: bigint;
  allowed: boolean;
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
  return { hf, debt, repaid, tip, allowed };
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

export interface VaultParams { triggerHf: bigint; targetHf: bigint; cooldown: bigint; tipBps: bigint }

/** The public immutables the page prints, read from the vault so the copy cannot drift from the contract. */
export async function readParams(): Promise<VaultParams> {
  const address = requireVault();
  const read = (functionName: "triggerHf" | "targetHf" | "cooldown" | "tipBps") => publicClient.readContract({ address, abi: kinVaultAbi, functionName });
  const [triggerHf, targetHf, cooldown, tipBps] = await Promise.all([read("triggerHf"), read("targetHf"), read("cooldown"), read("tipBps")]);
  return { triggerHf, targetHf, cooldown, tipBps };
}

export function describeParams(v: VaultParams): { trigger: string; target: string; cooldown: string; tip: string } {
  const hf = (x: bigint) => (Number(x) / 1e18).toFixed(2).replace(/0$/, "");
  const mins = Number(v.cooldown) / 60;
  return { trigger: hf(v.triggerHf), target: hf(v.targetHf), cooldown: mins >= 60 && mins % 60 === 0 ? `${mins / 60} hour${mins === 60 ? "" : "s"}` : `${mins} minutes`, tip: `${Number(v.tipBps) / 100} percent` };
}
