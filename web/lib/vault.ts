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
