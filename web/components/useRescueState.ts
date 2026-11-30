// File: web/components/useRescueState.ts
// Live read of one borrower for the rescue and demo screens: preview, pledge, record, the price guard, and the dry
// run of `rescue`. The dry run is an eth_call of the real function, so the page never enables a press that would revert.
// Only the newest read may land (F-13), and a refresh after a confirmed tx first waits for a node that has its block.
"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { encodeFunctionData, type Address } from "viem";
import { kinVaultAbi } from "@shared/kinvault-abi";
import { KIN_VAULT } from "@/lib/config";
import { explainError, type FriendlyError } from "@/lib/errors";
import { cooldownSentence } from "@/lib/format";
import { publicClient } from "@/lib/chain";
import {
  copyRules, endAction, readDebt, readGuard, readParamsOnce, readPledge, readPreview, readRecord, reasonFor, requireVault,
  type GuardView, type PledgeView, type Preview, type RecordView, type VaultParams,
} from "@/lib/vault";
import { createLatestGate, waitUntilAtLeast } from "./async-guards";

export interface RescueState {
  loading: boolean;
  error: string | null;
  preview: Preview | null;
  pledge: PledgeView | null;
  record: RecordView | null;
  debt: bigint | null;
  guard: GuardView | null;
  params: VaultParams | null;
  dry: { ok: boolean; reason: FriendlyError | null } | null;
  dryEnd: boolean | null;
  readAt: number | null;
}

const EMPTY: RescueState = { loading: true, error: null, preview: null, pledge: null, record: null, debt: null, guard: null, params: null, dry: null, dryEnd: null, readAt: null };

/** For a Cooldown refusal, replace "about an hour" with the real wait read from the vault (PD-6). */
function withCooldownTime(reason: FriendlyError, lastRescue: number, params: VaultParams | null): FriendlyError {
  if (reason.name !== "Cooldown" || !params) return reason;
  return { ...reason, body: cooldownSentence(lastRescue + Number(params.cooldown) - Math.floor(Date.now() / 1000)) };
}

/** Stand-in caller for the rehearsal when no wallet is connected. Leaving the caller unset makes the node
 * default to the zero address, and `rescue` pays its tip to the caller, so the transfer to address zero fails
 * with TransferFailed and the page reports a refusal that would not happen to any real user. Rescue is
 * permissionless and the plan does not depend on who presses, so any non-zero address returns the true answer
 * (checked on mainnet: 0x..dEaD and 0x1111..1111 both return the same repaid and tip as a funded caller). */
const REHEARSAL_CALLER = "0x000000000000000000000000000000000000dEaD" as Address;

/** eth_call of the exact calldata: the same gate the button has. */
async function dryCall(fn: "rescue" | "release" | "refund", borrower: Address, from?: Address | null): Promise<unknown> {
  try {
    await publicClient.call({ account: from ?? REHEARSAL_CALLER, to: requireVault(), data: encodeFunctionData({ abi: kinVaultAbi, functionName: fn, args: [borrower] }) });
    return null;
  } catch (err) {
    return err ?? new Error("refused");
  }
}

async function readAll(borrower: Address, from?: Address | null): Promise<RescueState> {
  const [preview, pledge, record, debt, guard, params] = await Promise.all([
    readPreview(borrower), readPledge(borrower), readRecord(borrower), readDebt(borrower), readGuard(), readParamsOnce().catch(() => null),
  ]);
  const now = Math.floor(Date.now() / 1000);
  const refusal = await dryCall("rescue", borrower, from);
  const reason = refusal ? reasonFor(pledge, withCooldownTime(explainError(refusal, copyRules(params)), pledge.lastRescue, params), now) : null;
  const end = endAction(pledge, now, preview.debt === 0n);
  const dryEnd = end === "release" || end === "refund" ? (await dryCall(end, borrower, from)) === null : null;
  return { loading: false, error: null, preview, pledge, record, debt, guard, params, dry: { ok: !refusal, reason }, dryEnd, readAt: Date.now() };
}

export function useRescueState(borrower: Address | null, from?: Address | null) {
  const [state, setState] = useState<RescueState>(EMPTY);
  const gate = useRef(createLatestGate());
  const shown = useRef<Address | null>(null);

  /** `minBlock`: the block of a just-confirmed tx; the read waits until the node has it. */
  const refresh = useCallback(async (minBlock?: bigint | null) => {
    const ticket = gate.current.begin();
    if (!borrower || !KIN_VAULT) { setState({ ...EMPTY, loading: false }); return; }
    const sameBorrower = shown.current === borrower;
    shown.current = borrower;
    // A different borrower never shows the previous one's numbers while its read is in flight.
    setState((s) => (sameBorrower ? { ...s, loading: true, error: null } : EMPTY));
    if (minBlock) await waitUntilAtLeast(() => publicClient.getBlockNumber({ cacheTime: 0 }), minBlock);
    try {
      const next = await readAll(borrower, from);
      if (gate.current.isCurrent(ticket)) setState(next);
    } catch (err) {
      if (gate.current.isCurrent(ticket)) setState({ ...EMPTY, loading: false, error: explainError(err).body });
    }
  }, [borrower, from]);

  useEffect(() => { void refresh(); }, [refresh]);
  return { state, refresh };
}
