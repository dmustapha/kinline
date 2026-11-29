// File: web/components/AddChainCard.tsx
// The manual "Add QIE Mainnet" card: the five values to paste into any wallet, plus a one-tap add for browsers that have one.
// This is the fallback when a wallet cannot add the network itself (Risks R27 and R11).
"use client";

import { useState } from "react";
import { ADD_CHAIN_PARAMS } from "@/lib/wallet";
import { Button, Card, Notice } from "./ui";
import { useWallet } from "./WalletProvider";

const ROWS: { label: string; value: string }[] = [
  { label: "Network name", value: ADD_CHAIN_PARAMS.chainName },
  { label: "RPC URL", value: ADD_CHAIN_PARAMS.rpcUrls[0] ?? "" },
  { label: "Chain ID", value: "1990" },
  { label: "Symbol", value: ADD_CHAIN_PARAMS.nativeCurrency?.symbol ?? "QIE" },
  { label: "Block explorer", value: ADD_CHAIN_PARAMS.blockExplorerUrls?.[0] ?? "" },
];

export function AddChainCard() {
  const { connect, busy, account } = useWallet();
  const [copied, setCopied] = useState<string | null>(null);

  async function copy(value: string) {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(value);
    } catch {
      setCopied(null);
    }
  }

  return (
    <Card id="add-chain">
      <p className="font-serif text-lg">Add QIE Mainnet to your wallet</p>
      <p className="mt-1 text-sm text-dim">Pressing Connect does this for you in most wallets. If yours cannot, paste these five values into its network settings by hand.</p>
      <dl className="mt-4 grid gap-3 text-sm sm:grid-cols-2">
        {ROWS.map((r) => (
          <div key={r.label} className="flex items-center justify-between gap-3 rounded-lg border border-line bg-ink/60 px-3 py-2">
            <div className="min-w-0"><dt className="text-xs text-dim">{r.label}</dt><dd className="break-all font-mono text-xs text-text">{r.value}</dd></div>
            <Button variant="ghost" className="min-h-9 shrink-0 px-3 py-1 text-xs" onClick={() => void copy(r.value)} aria-label={`Copy ${r.label}`}>{copied === r.value ? "Copied" : "Copy"}</Button>
          </div>
        ))}
      </dl>
      <div className="mt-4">
        {account ? <Notice tone="good">Connected on QIE Mainnet.</Notice> : <Button disabled={busy} onClick={() => void connect()}>{busy ? "Connecting" : "Add it and connect"}</Button>}
      </div>
    </Card>
  );
}
