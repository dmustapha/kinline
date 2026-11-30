// File: web/app/tour/Presenter.tsx
// The presenter's run, kept apart from the judge's five checks. Same logic as components/DemoGuided.tsx: the staged TEAM
// position is read from the chain now, READY only when it is under the line AND the dry run of the exact press passed;
// otherwise "Idle between demos". There is no fake-state, force or paste control anywhere.
"use client";

import { useState } from "react";
import { encodeFunctionData, type Address } from "viem";
import { kinVaultAbi } from "@shared/kinvault-abi";
import { HandHold } from "@/components/harbour";
import { demoSay } from "@/components/DemoGuided";
import { DustButton } from "@/components/DustButton";
import { TxStatus } from "@/components/TxStatus";
import { Button, LinkButton, Skeleton, TxLink } from "@/components/ui";
import { useRescueState } from "@/components/useRescueState";
import { SLOW_TEXT, useSlow } from "@/components/useSlow";
import { useTx } from "@/components/useTx";
import { useWallet } from "@/components/WalletProvider";
import { ARMED_BORROWER, SPARE_BORROWER } from "@/lib/config";
import { formatHealth } from "@/lib/format";
import { labelFor } from "@/lib/team";
import { describeParams, previewSentence, requireVault } from "@/lib/vault";

type Banner = { tone: "warn" | "info" | "bad" | "good"; text: string };
const TONE_TEXT: Record<Banner["tone"], string> = { warn: "text-sodium", info: "text-dim", bad: "text-garnet", good: "text-sodium" };

function useStaged(useSpare: boolean) {
  const { account } = useWallet();
  const target: Address | null = useSpare ? SPARE_BORROWER : ARMED_BORROWER;
  const { state, refresh } = useRescueState(target, account);
  const slow = useSlow(state.loading);
  const preview = state.preview;
  const ready = Boolean(preview?.allowed && state.dry?.ok);
  const banner: Banner = !target ? { tone: "warn", text: "No staged position is set for this run, so there is nothing to press. The recorded rescue below still opens." }
    : state.loading ? { tone: "info", text: slow ? `Reading the chain. ${SLOW_TEXT}` : "Reading the chain" }
    : state.error ? { tone: "bad", text: state.error }
    : ready ? { tone: "good", text: `READY: ${labelFor(target)} is under the rescue line (health ${preview ? formatHealth(preview.hf) : "?"}) and the dry run passed. Press when you are on the scene.` }
    : { tone: "info", text: `Idle between demos: ${state.dry?.reason?.body ?? "the position is not under the rescue line."} The TEAM position is armed only for a live run; the recorded rescue below still opens, and the recovery options are below.` };
  return { account, target, state, refresh, ready, banner };
}

function Lamp({ ready, banner, readAt, onCheck }: { ready: boolean; banner: Banner; readAt: number | null; onCheck: () => void }) {
  return (
    <div role="status" className="flex items-start gap-5">
      <svg viewBox="-30 -30 60 60" className="size-16 shrink-0" role="img" aria-label={ready ? "Rescue is lit: the press would go through" : "Rescue is dark: nothing to press right now"}>
        <HandHold state={ready ? "lit" : "dark"} cx={0} cy={0} r={20} />
      </svg>
      <div>
        <p className={`text-lg ${TONE_TEXT[banner.tone]}`}>{banner.text}</p>
        <p className="mt-2 flex flex-wrap items-center gap-x-3 text-xs text-faint">The staged wallets are TEAM wallets, labelled. The position was built by real borrowing earlier; no price was moved. Last read {readAt ? new Date(readAt).toISOString().slice(11, 19) + " UTC" : "n/a"}.
          <Button variant="ghost" onClick={onCheck}>Re-check now</Button></p>
      </div>
    </div>
  );
}

export function Presenter({ recordedTx }: { recordedTx: string }) {
  const [useSpare, setUseSpare] = useState(false);
  const [judge, setJudge] = useState(false);
  const { account, target, state, refresh, ready, banner } = useStaged(useSpare);
  const { state: tx, run, busy, lastBlock } = useTx();
  const say = demoSay(state.params ? describeParams(state.params).cooldown : undefined);
  const sentence = previewSentence(state.preview, state.params);

  async function press() {
    if (!target) return;
    if (await run({ to: requireVault(), data: encodeFunctionData({ abi: kinVaultAbi, functionName: "rescue", args: [target] }) })) await refresh(lastBlock());
  }

  return (
    <div className="grid gap-12 lg:grid-cols-12 lg:gap-16">
      <div className="lg:col-span-7">
        <div className="seg-track" role="group" aria-label="Who is driving">
          <button type="button" className="btn seg" aria-pressed={!judge} onClick={() => setJudge(false)}>Presenter run</button>
          <button type="button" className="btn seg" aria-pressed={judge} onClick={() => setJudge(true)}>Judge try (optional)</button>
        </div>
        <div className="plate mt-6 px-7 py-7 sm:px-9">
          <Lamp ready={ready} banner={banner} readAt={state.readAt} onCheck={() => void refresh()} />
          <div className="mt-7 border-t border-dashed border-line-strong pt-6">
            {judge ? (
              <>
                <p className="text-base text-dim">If you would like to press Rescue yourself, open the staged position, connect your own wallet, and press. You will need about 0.003 QIE for gas; the button below asks the team&apos;s capped gas wallet for 0.03 QIE once. The demo does not depend on you doing this.</p>
                <div className="mt-5 flex flex-wrap items-center gap-3">{target ? <LinkButton href={`/loan/${target}`}>Open the staged position</LinkButton> : null}<DustButton /></div>
              </>
            ) : (
              <>
                {!state.preview ? <Skeleton lines={1} /> : <p className="text-base text-text">{sentence ?? `Not available right now: ${state.dry?.reason?.body ?? "a rescue is not allowed for this position."}`}</p>}
                <div className="mt-5 flex flex-wrap items-center gap-3">
                  <Button size="lg" disabled={!ready || !account || busy} onClick={() => void press()}>{account ? "Press Rescue" : "Connect the presenter wallet first"}</Button>
                  {tx.phase === "done" && tx.hash ? <LinkButton variant="ghost" href={`/evidence?tx=${tx.hash}#status-truth`}>Show what the chain says</LinkButton> : null}
                </div>
                <div className="mt-4"><TxStatus state={tx} /></div>
                <p className="mt-4 text-sm text-dim">Live dry run now: {state.dry ? (state.dry.ok ? "would go through" : state.dry.reason?.body) : "reading"}</p>
              </>
            )}
          </div>
        </div>
        <div className="mt-8">
          <h3 className="text-lg font-semibold text-text">If something fails on the day</h3>
          <ul className="mt-3 space-y-2 text-sm text-dim">
            <li>The dry run is red: read the sentence in the lamp. It says why the chain would refuse. Nothing has been spent.</li>
            <li>The press fails after you sign: the page shows the plain reason and the technical detail. If the chain refused it, nothing changed. Re-check, then press again.</li>
            <li>The position drifted out of range: switch to the spare position. It is a real position built the same way.</li>
            <li>Everything fails: open the recorded real rescue{recordedTx ? <> (<TxLink hash={recordedTx} />)</> : null}. It is labelled recorded.</li>
          </ul>
          <div className="mt-4"><Button variant="ghost" disabled={!SPARE_BORROWER} onClick={() => setUseSpare((v) => !v)}>{useSpare ? "Back to the main position" : "Switch to the spare position"}</Button></div>
        </div>
      </div>
      <div className="lg:col-span-5">
        <h3 className="text-lg font-semibold text-text">What to say</h3>
        <ol className="mt-4 space-y-4 border-l border-line pl-6">
          {Object.entries(say).map(([n, line]) => <li key={n} className="text-sm text-dim"><span className="mr-2 font-mono text-sodium">{n}</span>{line}</li>)}
        </ol>
      </div>
    </div>
  );
}
