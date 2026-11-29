// File: web/components/useTx.ts
// One hook for every signature in the app: dry run first (eth_call, shows the real revert in plain words),
// then sign, then wait for the receipt. KinVault reverts on every failure, so a successful receipt is success for
// its calls. QIELend steps (BorrowFlow) answer with a return code instead, and that flow reads the chain after each step.
// Only one write runs at a time (F-4): a second press while one is in flight is ignored before it reaches the wallet.
"use client";

import { useCallback, useRef, useState } from "react";
import type { Address, Hex, TransactionReceipt } from "viem";
import { publicClient } from "@/lib/chain";
import { MINED_REVERTED, explainError, type FriendlyError } from "@/lib/errors";
import { ensureChain1990, walletClientFor } from "@/lib/wallet";
import { guarded, txBusy } from "./async-guards";
import { useWallet } from "./WalletProvider";

export type TxPhase = "idle" | "checking" | "signing" | "mining" | "unconfirmed" | "done" | "error";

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

/** Sends one request with no in-flight guard. Only ever called from inside runExclusive. */
export type RunOne = (req: TxRequest) => Promise<Hex | null>;

const IDLE: TxState = { phase: "idle", hash: null, error: null };
const RECEIPT_TRIES = 4;

export function useTx() {
  const { account, provider, connect } = useWallet();
  const [state, setState] = useState<TxState>(IDLE);
  const [inFlight, setInFlight] = useState(false);
  const flag = useRef(false);
  const lastBlock = useRef<bigint | null>(null);

  /** Dry run only: returns null when the call would succeed, otherwise the friendly reason. Needs no wallet. */
  const dryRun = useCallback(async (req: TxRequest, from?: Address): Promise<FriendlyError | null> => {
    try {
      await publicClient.call({ account: from ?? account ?? undefined, to: req.to, data: req.data, value: req.value ?? 0n });
      return null;
    } catch (err) {
      return explainError(err);
    }
  }, [account]);

  /** Waits for the receipt; a slow network keeps the hash on screen as "unconfirmed" and polls again (F-5). */
  const confirm = useCallback(async (hash: Hex): Promise<TransactionReceipt | null> => {
    for (let attempt = 0; attempt < RECEIPT_TRIES; attempt++) {
      try {
        return await publicClient.waitForTransactionReceipt({ hash, timeout: 90_000 });
      } catch (err) {
        const why = explainError(err);
        if (why.name !== "SentUnconfirmed") throw err;
        setState({ phase: "unconfirmed", hash, error: why });
      }
    }
    return null;
  }, []);

  const runOne = useCallback<RunOne>(async (req) => {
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
    let hash: Hex | null = null;
    try {
      await ensureChain1990(provider); // the wallet may have moved off chain 1990 since connecting (F-16)
      setState({ phase: "signing", hash: null, error: null });
      hash = await walletClientFor(provider, from).sendTransaction({ to: req.to, data: req.data, value: req.value ?? 0n });
      setState({ phase: "mining", hash, error: null });
      const receipt = await confirm(hash);
      if (!receipt) return null; // still "unconfirmed", hash and explorer link stay on screen
      if (receipt.status !== "success") throw new Error(MINED_REVERTED);
      lastBlock.current = receipt.blockNumber;
      setState({ phase: "done", hash, error: null });
      return hash;
    } catch (err) {
      setState({ phase: "error", hash, error: explainError(err) });
      return null;
    }
  }, [account, provider, connect, dryRun, confirm]);

  /** Holds the single in-flight slot across a whole sequence (approve then pledge). Any throw lands as a plain error. */
  const runExclusive = useCallback(async <T>(fn: (one: RunOne) => Promise<T>): Promise<T | null> => {
    return guarded(flag, async () => {
      setInFlight(true);
      setState(IDLE);
      try {
        return await fn(runOne);
      } catch (err) {
        setState((s) => ({ phase: "error", hash: s.hash, error: explainError(err) }));
        return null;
      } finally {
        setInFlight(false);
      }
    });
  }, [runOne]);

  const run = useCallback((req: TxRequest) => runExclusive((one) => one(req)), [runExclusive]);
  const reset = useCallback(() => setState(IDLE), []);
  const lastBlockSeen = useCallback(() => lastBlock.current, []);
  return { state, run, runExclusive, dryRun, reset, account, busy: txBusy(state.phase, inFlight), lastBlock: lastBlockSeen };
}
