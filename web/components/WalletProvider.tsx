// File: web/components/WalletProvider.tsx
// Wallet context and the connect button. A wallet is requested only at the moment of signing; pages read without one.
"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import type { Address, EIP1193Provider } from "viem";
import { discoverWallets, ensureChain1990, requestAccount, type DiscoveredWallet } from "@/lib/wallet";
import { explainError } from "@/lib/errors";
import { shortAddress } from "@/lib/format";
import { Button, Notice } from "./ui";

interface WalletState {
  wallets: DiscoveredWallet[];
  account: Address | null;
  provider: EIP1193Provider | null;
  walletName: string | null;
  busy: boolean;
  error: string | null;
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
  const listened = useRef(new WeakSet<EIP1193Provider>());

  useEffect(() => discoverWallets((w) => setWallets((prev) => (prev.some((p) => p.id === w.id) ? prev : [...prev, w]))), []);

  const connect = useCallback(
    async (id?: string): Promise<boolean> => {
      const wallet = wallets.find((w) => w.id === id) ?? selected ?? wallets[0];
      if (!wallet) {
        setError("No wallet found in this browser. Install QIE Wallet or MetaMask, or open this page inside the wallet's own browser.");
        return false;
      }
      setBusy(true);
      setError(null);
      try {
        const addr = await requestAccount(wallet.provider);
        await ensureChain1990(wallet.provider);
        setSelected(wallet);
        setAccount(addr);
        if (!listened.current.has(wallet.provider)) {
          listened.current.add(wallet.provider);
          wallet.provider.on?.("accountsChanged", (accs: unknown) => setAccount((Array.isArray(accs) ? (accs[0] as Address | undefined) : undefined) ?? null));
        }
        return true;
      } catch (err) {
        setError(explainError(err).body);
        return false;
      } finally {
        setBusy(false);
      }
    },
    [wallets, selected],
  );

  const value = useMemo<WalletState>(
    () => ({ wallets, account, provider: selected?.provider ?? null, walletName: selected?.name ?? null, busy, error, connect }),
    [wallets, account, selected, busy, error, connect],
  );
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function ConnectButton() {
  const { wallets, account, walletName, busy, error, connect } = useWallet();
  if (account) {
    return <span className="rounded-lg border border-line px-3 py-2 font-mono text-xs text-dim" title={walletName ?? undefined}>{shortAddress(account)}</span>;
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
      {error ? <Notice tone="bad">{error} <a href="/proof#add-chain">Add the network by hand</a></Notice> : null}
    </div>
  );
}
