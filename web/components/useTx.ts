// File: web/components/useTx.ts
// One hook for every signature in the app: dry run first (eth_call, shows the real revert in plain words),
// then sign, then wait for the receipt. A mined transaction is not treated as success until the caller's own
// `verify` reads the chain, because QIELend answers failures with a return code, not a revert.
"use client";

import { useCallback, useState } from "react";
import type { Address, Hex } from "viem";
import { publicClient } from "@/lib/chain";
import { explainError, type FriendlyError } from "@/lib/errors";
import { walletClientFor } from "@/lib/wallet";
import { useWallet } from "./WalletProvider";

export type TxPhase = "idle" | "checking" | "signing" | "mining" | "done" | "error";

export interface TxRequest {
  to: Address;
  data: Hex;
  value?: bigint;
}

export interface TxState {
  phase: TxPhase;
  hash: Hex | null;
  error: FriendlyError | null;
}

const IDLE: TxState = { phase: "idle", hash: null, error: null };

export function useTx() {
  const { account, provider, connect } = useWallet();
  const [state, setState] = useState<TxState>(IDLE);

  /** Dry run only: returns null when the call would succeed, otherwise the friendly reason. Needs no wallet. */
  const dryRun = useCallback(async (req: TxRequest, from?: Address): Promise<FriendlyError | null> => {
    try {
      await publicClient.call({ account: from ?? account ?? undefined, to: req.to, data: req.data, value: req.value ?? 0n });
      return null;
    } catch (err) {
      return explainError(err);
    }
  }, [account]);

  const run = useCallback(async (req: TxRequest): Promise<Hex | null> => {
    const from = account;
    if (!from || !provider) {
      await connect(); // the wallet opens now; the person presses the button again once connected
      return null;
    }
    setState({ phase: "checking", hash: null, error: null });
    const refused = await dryRun(req, from);
    if (refused) {
      setState({ phase: "error", hash: null, error: refused });
      return null;
    }
    try {
      setState({ phase: "signing", hash: null, error: null });
      const hash = await walletClientFor(provider, from).sendTransaction({ to: req.to, data: req.data, value: req.value ?? 0n });
      setState({ phase: "mining", hash, error: null });
      const receipt = await publicClient.waitForTransactionReceipt({ hash, timeout: 90_000 });
      if (receipt.status !== "success") throw new Error("The transaction was mined but did not go through.");
      setState({ phase: "done", hash, error: null });
      return hash;
    } catch (err) {
      setState((s) => ({ phase: "error", hash: s.hash, error: explainError(err) }));
      return null;
    }
  }, [account, provider, connect, dryRun]);

  const reset = useCallback(() => setState(IDLE), []);
  return { state, run, dryRun, reset, account };
}
