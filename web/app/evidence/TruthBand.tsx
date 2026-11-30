// File: web/app/evidence/TruthBand.tsx
// #status-truth: the wallet tool's answer beside the chain's own reading of the same transaction, for the three real
// borrows that mined and did nothing, and our rescue for contrast. Same endpoint and states as the status-truth feature;
// it talks to the API only, so removing the feature leaves this band saying there is no answer instead of breaking.
"use client";

import { useEffect, useState } from "react";
import { FAILED_BORROWS } from "@/lib/config";
import { RESCUE_TX } from "@/lib/proof";
import { Wrap } from "@/components/Shell";
import { Notice, Pill, Skeleton, TxLink } from "@/components/ui";

interface Reading { verdict?: string; sentence?: string; failure?: { error: string; errorName: string; info: string; infoName: string; detail: string; detailName: string } | null }
interface Answer { ok: boolean; message?: string; mcp?: { reachable: boolean; txStatus: string | null; error: string | null }; chain?: Reading; disagree?: boolean }

const VERDICT_WORDS: Record<string, string> = { FAILED_QUIETLY: "failed quietly" };

function Panes({ answer }: { answer: Answer }) {
  const tool = answer.mcp;
  const verdict = answer.chain?.verdict ?? "unclear";
  const failed = verdict === "FAILED_QUIETLY";
  return (
    <div className="grid items-stretch gap-0 overflow-hidden rounded-2xl border border-line md:grid-cols-2">
      <div className="sheet rounded-none border-0 px-8 py-9">
        <p className="text-sm text-faint">The official wallet tool says</p>
        <p className="mt-3 text-display font-semibold tracking-tight text-text">{tool?.reachable ? (tool.txStatus ?? "no status") : "unreachable"}</p>
        {tool?.error ? <p className="mt-2 text-sm text-garnet">{tool.error}</p> : <p className="mt-2 text-sm text-dim">It reads the receipt status, which is 1 when the transaction mined.</p>}
      </div>
      <div className="well rounded-none border-0 border-t border-line px-8 py-9 md:border-l md:border-t-0">
        <p className="text-sm text-faint">The chain says</p>
        <p className={`mt-3 text-display font-semibold tracking-tight ${failed ? "text-garnet" : "text-emerald"}`}>{VERDICT_WORDS[verdict] ?? verdict.toLowerCase()}</p>
        <p className="mt-2 text-sm text-dim">{answer.chain?.sentence}</p>
        {answer.chain?.failure ? (
          <details className="mt-3 text-sm"><summary>QIELend&apos;s own failure event</summary>
            <p className="mt-1 break-all border-l border-line pl-4 text-dim">error {answer.chain.failure.error} ({answer.chain.failure.errorName}), info {answer.chain.failure.info} ({answer.chain.failure.infoName}), detail {answer.chain.failure.detail} ({answer.chain.failure.detailName})</p>
          </details>
        ) : null}
      </div>
    </div>
  );
}

export function TruthBand({ initialTx }: { initialTx: string }) {
  const [tx, setTx] = useState(initialTx || FAILED_BORROWS[0]);
  const [answer, setAnswer] = useState<Answer | null>(null);
  const [busy, setBusy] = useState(false);

  async function load(hash: string) {
    setTx(hash);
    setBusy(true);
    try { setAnswer((await (await fetch(`/api/status-truth?tx=${hash}`, { cache: "no-store" })).json()) as Answer); }
    catch { setAnswer({ ok: false, message: "Could not reach the status service." }); }
    finally { setBusy(false); }
  }

  useEffect(() => { void load(tx); }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const choices = [...FAILED_BORROWS.map((h, i) => ({ h, label: `Failed borrow ${i + 1}` })), ...(RESCUE_TX ? [{ h: RESCUE_TX, label: "Our rescue" }] : [])];
  return (
    <section id="status-truth" aria-labelledby="truth-h" className="ground-ripple scroll-mt-6">
      <Wrap className="py-24 lg:py-28">
        <div className="mx-auto max-w-3xl text-center">
          <h2 id="truth-h" className="text-3xl font-semibold tracking-tight text-text">A transaction can say success and do nothing.</h2>
          <p className="mx-auto mt-5 max-w-prose text-base text-dim">QIELend answers a failed action with a code, not an error, so a borrow can mine with status 1 and still lend nothing. Pick a real transaction and read both answers. This is why the vault reads QIELend&apos;s own debt and never a receipt.</p>
        </div>
        <div className="mt-10 flex flex-col items-center gap-3">
          <div className="seg-track flex-wrap justify-center" role="group" aria-label="Real transactions to check">
            {choices.map((c) => <button type="button" key={c.h} className="btn seg" aria-pressed={tx === c.h} onClick={() => void load(c.h)}>{c.label}</button>)}
          </div>
          <p className="text-sm text-dim">Transaction <TxLink hash={tx} />{tx === RESCUE_TX ? " (our TEAM rescue, for contrast: a repay QIELend accepted)" : null}</p>
        </div>
        <div className="mx-auto mt-8 max-w-5xl" aria-live="polite">
          {busy || !answer ? <div className="sheet px-8 py-9"><Skeleton lines={4} /></div> : !answer.ok ? <Notice tone="bad" title="No answer">{answer.message ?? "The comparison service did not answer."}</Notice> : <Panes answer={answer} />}
          {answer?.disagree ? <div className="mt-5"><Notice tone="warn" title="They disagree">The wallet tool calls it a success. QIELend itself says it failed. This is why the vault reads QIELend&apos;s own debt and return code and never a receipt.</Notice></div> : null}
          <p className="mt-6 text-center text-sm text-dim"><Pill>Display only</Pill> A disclosed presentation feature. The vault never calls the wallet tool and the loop works with this page deleted.</p>
        </div>
      </Wrap>
    </section>
  );
}
