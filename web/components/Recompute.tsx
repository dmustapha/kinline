// File: web/components/Recompute.tsx
// "Recompute" button for /census: re-reads the census endpoint and shows the block it was computed at, plus the one curl.
"use client";

import { useState } from "react";
import { Button, Notice } from "./ui";

export function Recompute({ origin }: { origin: string }) {
  const [text, setText] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function go() {
    setBusy(true);
    try {
      const body = (await (await fetch("/api/census.json", { cache: "no-store" })).json()) as { block?: number; headline?: string; stale?: boolean; message?: string };
      setText(body.headline ? `Recomputed at block ${body.block}${body.stale ? " (stale snapshot)" : ""}. ${body.headline}` : (body.message ?? "No answer."));
    } catch {
      setText("Could not reach the census endpoint.");
    } finally { setBusy(false); }
  }

  return (
    <div className="space-y-3">
      <Button onClick={() => void go()} disabled={busy}>{busy ? "Recomputing" : "Recompute from the chain"}</Button>
      {text ? <Notice tone="info">{text}</Notice> : null}
      <p className="text-sm text-dim">Without the app: <code className="break-all text-text">curl -s {origin}/api/census.json | jq .headline</code></p>
    </div>
  );
}
