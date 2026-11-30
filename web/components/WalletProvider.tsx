// File: web/components/WalletProvider.tsx
// Wallet context and the connect button. A wallet is requested only at the moment of signing; pages read without one.
"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import type { Address, EIP1193Provider } from "viem";
import { accountFromEvent, discoverWallets, ensureChain1990, isQieChain, requestAccount, restoreAccount, type DiscoveredWallet } from "@/lib/wallet";
import { explainError, needsManualAdd } from "@/lib/errors";
import { shortAddress } from "@/lib/format";
import { Button, Notice } from "./ui";

interface WalletState {
  wallets: DiscoveredWallet[];
  account: Address | null;
  provider: EIP1193Provider | null;
  walletName: string | null;
  busy: boolean;
  error: string | null;
  /** The error's name, so the page offers "add the network by hand" only where that is the fix (F-25). */
  errorName: string | null;
  /** True when the connected wallet moved off QIE Mainnet after connecting (F-16). */
  wrongChain: boolean;
  connect: (id?: string) => Promise<boolean>;
}

const Ctx = createContext<WalletState | null>(null);

export function useWallet(): WalletState {
  const value = useContext(Ctx);
  if (!value) throw new Error("useWallet must be used inside WalletProvider");
  return value;
}

export function WalletProvider({ children }: { children: ReactNode }) {
  const [wallets, setWallets] = useState<DiscoveredWallet[]>([]);
  const [selected, setSelected] = useState<DiscoveredWallet | null>(null);
  const [account, setAccount] = useState<Address | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [errorName, setErrorName] = useState<string | null>(null);
  const [wrongChain, setWrongChain] = useState(false);
  const tried = useRef(new Set<string>());

  useEffect(() => discoverWallets((w) => setWallets((prev) => (prev.some((p) => p.id === w.id) ? prev : [...prev, w]))), []);

  // Silent restore: a wallet that already connected this site comes back on load and after a full reload, no prompt.
  useEffect(() => {
    if (selected) return;
    for (const w of wallets) {
      if (tried.current.has(w.id)) continue;
      tried.current.add(w.id);
      void restoreAccount(w.provider).then((hit) => {
        if (!hit) return;
        setSelected((cur) => cur ?? w);
        setAccount((cur) => cur ?? hit.account);
        setWrongChain(!hit.onQie);
      });
    }
  }, [wallets, selected]);

  // Listen to the selected wallet only, and stop listening when it changes.
  useEffect(() => {
    const provider = selected?.provider;
    if (!provider?.on) return;
    // A wallet event is untrusted input (stress ST-FE-2): only a real address becomes the account, anything else disconnects.
    const onAccounts = (accs: unknown) => setAccount(accountFromEvent(accs));
    const onChain = (chainId: unknown) => setWrongChain(!isQieChain(chainId));
    provider.on("accountsChanged", onAccounts);
    provider.on("chainChanged", onChain);
    return () => {
      provider.removeListener?.("accountsChanged", onAccounts);
      provider.removeListener?.("chainChanged", onChain);
    };
  }, [selected]);

  const connect = useCallback(
    async (id?: string): Promise<boolean> => {
      const wallet = wallets.find((w) => w.id === id) ?? selected ?? wallets[0];
      if (!wallet) {
        setError("No wallet found in this browser. Install QIE Wallet or MetaMask, or open this page inside the wallet's own browser.");
        setErrorName("NoWallet");
        return false;
      }
      setBusy(true);
      setError(null);
      setErrorName(null);
      try {
        const addr = await requestAccount(wallet.provider);
        await ensureChain1990(wallet.provider);
        setSelected(wallet);
        setAccount(addr);
        setWrongChain(false);
        return true;
      } catch (err) {
        const why = explainError(err);
        setError(why.body);
        setErrorName(why.name);
        return false;
      } finally {
        setBusy(false);
      }
    },
    [wallets, selected],
  );

  const value = useMemo<WalletState>(
    () => ({ wallets, account, provider: selected?.provider ?? null, walletName: selected?.name ?? null, busy, error, errorName, wrongChain, connect }),
    [wallets, account, selected, busy, error, errorName, wrongChain, connect],
  );
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function ConnectButton() {
  const { wallets, account, walletName, busy, error, errorName, wrongChain, connect } = useWallet();
  if (account) {
    return (
      <div className="flex flex-col items-end gap-2">
        <span className="rounded-lg border border-line px-3 py-2 font-mono text-xs text-dim" title={walletName ?? undefined}>{shortAddress(account)}</span>
        {wrongChain ? <Notice tone="warn">Your wallet is on another network. The next action asks it to switch back to QIE Mainnet.</Notice> : null}
      </div>
    );
  }
  return (
    <div className="flex flex-col items-end gap-2">
      {wallets.length > 1 ? (
        <div className="flex flex-wrap justify-end gap-2">
          {wallets.map((w) => <Button key={w.id} variant="ghost" disabled={busy} onClick={() => void connect(w.id)}>{w.name}</Button>)}
        </div>
      ) : (
        <Button variant="ghost" disabled={busy} onClick={() => void connect()}>{busy ? "Connecting" : "Connect wallet"}</Button>
      )}
      {error ? <Notice tone="bad">{error} {needsManualAdd(errorName) ? <a href="/evidence#add-chain">Add the network by hand</a> : null}</Notice> : null}
    </div>
  );
}
