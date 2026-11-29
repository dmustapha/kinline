// File: web/components/TxStatus.tsx
// Plain-language progress and error display for one transaction. Technical reason sits behind a disclosure.
"use client";

import type { TxState } from "./useTx";
import { Details, Notice, TxLink } from "./ui";

const WORDS: Record<string, string> = {
  checking: "Checking that this will work before you sign.",
  signing: "Waiting for your wallet. Confirm the transaction there.",
  mining: "Sent. Waiting for the network to confirm.",
};

export function TxStatus({ state }: { state: TxState }) {
  if (state.phase === "idle") return null;
  if ((state.phase === "error" || state.phase === "unconfirmed") && state.error) {
    return (
      <Notice tone={state.phase === "unconfirmed" ? "warn" : "bad"} title={state.error.title}>
        {state.error.body} {state.hash ? <TxLink hash={state.hash} /> : null}
        <Details summary="Technical details">
          <code className="break-all text-xs">{state.error.name}: {state.error.detail}</code>
        </Details>
      </Notice>
    );
  }
  if (state.phase === "done") {
    return <Notice tone="good" title="Done">Confirmed on QIE. {state.hash ? <TxLink hash={state.hash} /> : null}</Notice>;
  }
  return <Notice tone="info">{WORDS[state.phase]} {state.hash ? <TxLink hash={state.hash} /> : null}</Notice>;
}
