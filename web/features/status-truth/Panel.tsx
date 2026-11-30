// File: web/features/status-truth/Panel.tsx
// "The wallet tool says X, the chain says Y" for one transaction. A disclosed presentation feature, not a layer.
"use client";

import { useEffect, useState } from "react";
import { FAILED_BORROWS } from "../../lib/config";
import { RESCUE_TX } from "../../lib/proof";
import { Card, Details, Notice, PageHead, Pill, Skeleton, TxLink } from "../../components/ui";
import type { ChainReading } from "./decode";

interface Answer {
  ok: boolean;
  message?: string;
  tx?: string;
  mcp?: { reachable: boolean; txStatus: string | null; error: string | null };
  chain?: ChainReading;
  disagree?: boolean;
}

export function StatusTruthPanel({ initialTx }: { initialTx: string }) {
  const [tx, setTx] = useState(initialTx || FAILED_BORROWS[0]);
  const [answer, setAnswer] = useState<Answer | null>(null);
  const [busy, setBusy] = useState(false);

  async function load(hash: string) {
    setBusy(true);
    try { setAnswer((await (await fetch(`/api/status-truth?tx=${hash}`, { cache: "no-store" })).json()) as Answer); }
    catch { setAnswer({ ok: false, message: "Could not reach the status service." }); }
    finally { setBusy(false); }
  }

  useEffect(() => { void load(tx); }, []); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <div className="mx-auto max-w-read space-y-6">
      <PageHead title="What the wallet tool says, and what the chain says" lede="QIELend answers a failed action with a code, not an error, so a transaction can mine with status 1 and still do nothing. Pick a transaction and read both answers." />
      <Card>
        <div className="well inline-flex flex-wrap gap-1 p-1" role="group" aria-label="Real transactions to check">
          {FAILED_BORROWS.map((h, i) => <button type="button" key={h} className="btn seg" aria-pressed={tx === h} onClick={() => { setTx(h); void load(h); }}>Failed borrow {i + 1}</button>)}
          {RESCUE_TX ? <button type="button" className="btn seg" aria-pressed={tx === RESCUE_TX} onClick={() => { setTx(RESCUE_TX); void load(RESCUE_TX); }}>Our rescue</button> : null}
        </div>
        <p className="mt-3 text-sm text-dim">Transaction <TxLink hash={tx} />{tx === RESCUE_TX ? " (our TEAM rescue, for contrast: a repay QIELend accepted)" : null}</p>
      </Card>
      {busy || !answer ? <Skeleton lines={4} /> : !answer.ok ? <Notice tone="bad" title="No answer">{answer.message}</Notice> : (
        <div className="grid gap-4 sm:grid-cols-2 sm:items-start">
          <Card plane="well">
            <p className="text-sm text-faint">The official wallet tool says</p>
            <p className="mt-2 text-3xl text-text">{answer.mcp?.reachable ? (answer.mcp.txStatus ?? "no status") : "unreachable"}</p>
            {answer.mcp?.error ? <p className="mt-1 text-sm text-garnet">{answer.mcp.error}</p> : null}
          </Card>
          <Card>
            <p className="text-sm text-faint">The chain says</p>
            <p className={`mt-2 text-3xl ${answer.chain?.verdict === "FAILED_QUIETLY" ? "text-garnet" : "text-text"}`}>{answer.chain?.verdict === "FAILED_QUIETLY" ? "failed quietly" : (answer.chain?.verdict ?? "unclear").toLowerCase()}</p>
            <p className="mt-2 text-sm text-dim">{answer.chain?.sentence}</p>
            {answer.chain?.failure ? <Details summary="QIELend's own failure event"><p className="break-all">error {answer.chain.failure.error} ({answer.chain.failure.errorName}), info {answer.chain.failure.info} ({answer.chain.failure.infoName}), detail {answer.chain.failure.detail} ({answer.chain.failure.detailName})</p></Details> : null}
          </Card>
        </div>
      )}
      {answer?.disagree ? <Notice tone="warn" title="They disagree">The wallet tool calls it a success. QIELend itself says it failed. This is why the vault reads QIELend's own debt and return code and never a receipt.</Notice> : null}
      <p className="text-sm text-dim"><Pill>MCP_PRESENTATION_ONLY</Pill> A disclosed presentation feature. The vault never calls the wallet tool and the loop works with this page deleted.</p>
    </div>
  );
}
