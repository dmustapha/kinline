// File: web/components/DustButton.tsx
// Asks /api/dust for the capped gas drip (0.03 QIE, once per address, disclosed TEAM wallet). Optional: only needed when a
// visiting wallet holds no QIE for gas.
"use client";

import { useState } from "react";
import { Button, Notice, TxLink } from "./ui";
import { useWallet } from "./WalletProvider";

export function DustButton() {
  const { account, connect } = useWallet();
  const [result, setResult] = useState<{ ok: boolean; message: string; tx?: string } | null>(null);
  const [busy, setBusy] = useState(false);

  async function ask() {
    if (!account) { await connect(); return; }
    setBusy(true);
    try {
      const res = await fetch("/api/dust", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ address: account }) });
      const body = (await res.json()) as { ok: boolean; message?: string; txHash?: string; label?: string };
      setResult({ ok: body.ok, message: body.ok ? (body.label ?? "Sent.") : (body.message ?? "Refused."), tx: body.txHash });
    } catch {
      setResult({ ok: false, message: "Could not reach the drip service. Ask the team for a few cents of QIE." });
    } finally { setBusy(false); }
  }

  return (
    <div className="space-y-2">
      <Button variant="ghost" onClick={() => void ask()} disabled={busy}>{busy ? "Sending" : account ? "Get 0.03 QIE for gas" : "Connect to get gas"}</Button>
      <p className="text-xs text-dim">Sent by a disclosed TEAM wallet that holds only cents. One drip per address, 0.30 QIE in total.</p>
      {result ? <Notice tone={result.ok ? "good" : "warn"}>{result.message} {result.tx ? <TxLink hash={result.tx} /> : null}</Notice> : null}
    </div>
  );
}
