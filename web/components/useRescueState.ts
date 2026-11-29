// File: web/components/useRescueState.ts
// Live read of one borrower for the rescue and demo screens: preview, pledge, record, and the dry run of `rescue`.
// The dry run is an eth_call of the real function, so the page never enables a press that would revert.
"use client";

import { useCallback, useEffect, useState } from "react";
import { encodeFunctionData, type Address } from "viem";
import { kinVaultAbi } from "@shared/kinvault-abi";
import { KIN_VAULT } from "@/lib/config";
import { explainError, type FriendlyError } from "@/lib/errors";
import { cooldownSentence } from "@/lib/format";
import { publicClient } from "@/lib/chain";
import { endAction, readDebt, readPledge, readPreview, readRecord, requireVault, type PledgeView, type Preview, type RecordView } from "@/lib/vault";

export interface RescueState {
  loading: boolean;
  error: string | null;
  preview: Preview | null;
  pledge: PledgeView | null;
  record: RecordView | null;
  debt: bigint | null;
  dry: { ok: boolean; reason: FriendlyError | null } | null;
  dryEnd: boolean | null;
  readAt: number | null;
}

const EMPTY: RescueState = { loading: true, error: null, preview: null, pledge: null, record: null, debt: null, dry: null, dryEnd: null, readAt: null };

/** For a Cooldown refusal, replace "about an hour" with the real wait read from the vault (PD-6). Falls back to the generic copy. */
async function withCooldownTime(reason: FriendlyError, lastRescue: number): Promise<FriendlyError> {
  if (reason.name !== "Cooldown") return reason;
  try {
    const cooldown = await publicClient.readContract({ address: requireVault(), abi: kinVaultAbi, functionName: "cooldown" });
    return { ...reason, body: cooldownSentence(lastRescue + Number(cooldown) - Math.floor(Date.now() / 1000)) };
  } catch {
    return reason;
  }
}

/** eth_call of the exact release or refund calldata: the same gate Rescue has. */
async function dryRun(fn: "release" | "refund", borrower: Address, from?: Address | null): Promise<boolean> {
  try {
    await publicClient.call({ account: from ?? undefined, to: requireVault(), data: encodeFunctionData({ abi: kinVaultAbi, functionName: fn, args: [borrower] }) });
    return true;
  } catch {
    return false;
  }
}

export function useRescueState(borrower: Address | null, from?: Address | null) {
  const [state, setState] = useState<RescueState>(EMPTY);

  const refresh = useCallback(async () => {
    if (!borrower || !KIN_VAULT) { setState({ ...EMPTY, loading: false }); return; }
    setState((s) => ({ ...s, loading: true, error: null }));
    try {
      const [preview, pledge, record, debt] = await Promise.all([readPreview(borrower), readPledge(borrower), readRecord(borrower), readDebt(borrower)]);
      let dry: RescueState["dry"] = null;
      try {
        await publicClient.call({ account: from ?? undefined, to: requireVault(), data: encodeFunctionData({ abi: kinVaultAbi, functionName: "rescue", args: [borrower] }) });
        dry = { ok: true, reason: null };
      } catch (err) {
        dry = { ok: false, reason: await withCooldownTime(explainError(err), pledge.lastRescue) };
      }
      const end = endAction(pledge, Math.floor(Date.now() / 1000), preview.debt === 0n);
      const dryEnd = end === "release" || end === "refund" ? await dryRun(end, borrower, from) : null;
      setState({ loading: false, error: null, preview, pledge, record, debt, dry, dryEnd, readAt: Date.now() });
    } catch (err) {
      setState({ ...EMPTY, loading: false, error: explainError(err).body });
    }
  }, [borrower, from]);

  useEffect(() => { void refresh(); }, [refresh]);
  return { state, refresh };
}
