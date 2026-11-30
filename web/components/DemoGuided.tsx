// File: web/components/DemoGuided.tsx
// /demo: the PRESENTER-DRIVEN guided run (borrow, pledge, rescue, census, status-truth), run end to end by the team,
// plus a separate OPTIONAL judge-try mode. A judge pressing Rescue on their own phone is a bonus, never a dependency.
// Honesty rules: every state shown is read from chain now; there is no fake-state, force or paste control anywhere.
"use client";

import { useState } from "react";
import { encodeFunctionData, type Address } from "viem";
import { kinVaultAbi } from "@shared/kinvault-abi";
import { ARMED_BORROWER, FAILED_BORROWS, KIN_VAULT, SPARE_BORROWER } from "@/lib/config";
import { formatHealth, healthFigure } from "@/lib/format";
import { describeParams, healthReading, previewSentence, requireVault } from "@/lib/vault";
import { labelFor } from "@/lib/team";
import { Button, Card, LinkButton, Notice, PageHead, Pill, SheetTitle, Skeleton, TxLink } from "./ui";
import { DustButton } from "./DustButton";
import { TxStatus } from "./TxStatus";
import { useRescueState } from "./useRescueState";
import { SLOW_TEXT, useSlow } from "./useSlow";
import { useTx } from "./useTx";
import { useWallet } from "./WalletProvider";

const RECORDED_TX = process.env.NEXT_PUBLIC_RECORDED_RESCUE_TX ?? "";

type Mode = "presenter" | "judge";

/**
 * What the presenter says at each step, as data so the copy is pinned by a test (F-1, F-8). `cooldown` is read from the
 * vault ("1 hour"). Step 6: the chain checks the cooldown BEFORE health (PD-6), so a second press right after a rescue
 * reverts Cooldown; never say it was refused for being healthy.
 */
export function demoSay(cooldown = "1 hour"): Record<1 | 2 | 3 | 4 | 5 | 6 | 7 | 8, string> {
  return {
    1: "No liquidation has fired on QIELend yet. Once a loan's health falls below 1.0, any stranger can liquidate it. This page counts every address, and our wallets are marked TEAM.",
    2: "A fresh wallet holds two QIE and wants dollars. The page caps the loan with room to spare. Each step is checked on chain.",
    3: "A backer is bound to exactly one borrower address, with dollars or plain QIE. A pledge turns active only when QIELend itself reports debt.",
    4: "This borrow mined with status one. The wallet tool says success, QIELend says failed. The vault never calls that tool.",
    5: "This is the same call any stranger can make. The position, the backer and the caller here are all our own labelled TEAM wallets, so this is a proof of the mechanism, not a customer. The vault repays only what is needed, and the whole press is undone unless QIELend says yes.",
    6: `Press it again right away and the vault refuses: a rescue just happened, so the ${cooldown} cooldown applies. Once the cooldown is over, the same press is refused because the loan is back above the line. There is no function that sends the pledge anywhere else.`,
    7: "When the borrower repays, the rest of the pledge returns to the backer and the borrower's record grows by one.",
    8: "Recompute it yourself. The external count reads what the chain says.",
  };
}

function Step({ n, title, say, children }: { n: number; title: string; say: string; children: React.ReactNode }) {
  return (
    <li className="grid gap-x-5 gap-y-2 px-5 py-5 sm:grid-cols-12 sm:px-7">
      <p className="flex items-baseline gap-3 sm:col-span-4"><span className="font-mono text-xs text-amber">{n}</span><span className="text-lg font-medium text-text">{title}</span></p>
      <div className="sm:col-span-8">
        <p className="text-sm text-dim"><span className="text-faint">Say:</span> {say}</p>
        <div className="mt-3 flex flex-wrap items-center gap-3">{children}</div>
      </div>
    </li>
  );
}

/** The small health pill; an unreadable health (price check refusing, or no QIE collateral) is never shown as 0 (F-2). */
function HealthPill({ reading }: { reading: ReturnType<typeof healthReading> }) {
  if (reading.kind === "no-loan") return <Pill>no loan</Pill>;
  if (reading.kind === "unreadable") return <Pill>health not shown: price check or collateral</Pill>;
  return <Pill tone={reading.kind === "above-line" ? "good" : "warn"}>health {healthFigure(reading.value)}</Pill>;
}

export function DemoGuided() {
  const { account } = useWallet();
  const [mode, setMode] = useState<Mode>("presenter");
  const [useSpare, setUseSpare] = useState(false);
  const target: Address | null = useSpare ? SPARE_BORROWER : ARMED_BORROWER;
  const { state, refresh } = useRescueState(target, account);
  const { state: tx, run, busy, lastBlock } = useTx();
  const slow = useSlow(state.loading);

  if (!KIN_VAULT) return <Notice tone="warn" title="Not deployed yet">KinVault is not on mainnet yet, so the guided run has nothing to run. It lights up when the address is set.</Notice>;

  const preview = state.preview;
  const ready = Boolean(preview?.allowed && state.dry?.ok);
  const say = demoSay(state.params ? describeParams(state.params).cooldown : undefined);
  const sentence = previewSentence(preview, state.params);
  const reading = preview ? healthReading(preview.hf, preview.debt, state.params?.triggerHf) : null;
  const banner = !target ? { tone: "warn" as const, text: "No staged position is set for this run, so there is nothing to press. The recorded rescue below still opens." }
    : state.loading ? { tone: "info" as const, text: slow ? `Reading the chain. ${SLOW_TEXT}` : "Reading the chain" }
    : state.error ? { tone: "bad" as const, text: state.error }
    : ready ? { tone: "good" as const, text: `READY: ${labelFor(target)} is under the rescue line (health ${preview ? formatHealth(preview.hf) : "?"}) and the dry run passed. Press when you are on the scene.` }
    : { tone: "info" as const, text: `Idle between demos: ${state.dry?.reason?.body ?? "the position is not under the rescue line."} The TEAM position is armed only for a live run; the recorded rescue below still opens, and the recovery options are below.` };

  async function press() {
    if (!target) return;
    if (await run({ to: requireVault(), data: encodeFunctionData({ abi: kinVaultAbi, functionName: "rescue", args: [target] }) })) await refresh(lastBlock());
  }

  return (
    <div className="mx-auto max-w-read space-y-6">
      <PageHead title="Demo" lede="The presenter's guided run, kept apart from the user path. Every step opens the real page; nothing here changes state without a transaction." />
      <div className="well inline-flex gap-1 p-1" role="group" aria-label="Demo mode">
        <button type="button" className="btn seg" aria-pressed={mode === "presenter"} onClick={() => setMode("presenter")}>Presenter guided run</button>
        <button type="button" className="btn seg" aria-pressed={mode === "judge"} onClick={() => setMode("judge")}>Judge try (optional)</button>
      </div>
      <Notice tone={banner.tone} title="State of the staged position">{banner.text}</Notice>
      <p className="text-xs text-faint">The staged wallets are TEAM wallets, labelled. The position was built by real borrowing earlier; no price was moved. Last read {state.readAt ? new Date(state.readAt).toISOString().slice(11, 19) + " UTC" : "n/a"}. <Button variant="ghost" onClick={() => void refresh()}>Re-check now</Button></p>

      {mode === "presenter" ? (
        <ol className="sheet divide-y divide-line">
          <Step n={1} title="The honest census" say={say[1]}><LinkButton variant="ghost" href="/census">Open the census</LinkButton></Step>
          <Step n={2} title="A guided borrow" say={say[2]}><LinkButton variant="ghost" href="/app/borrow">Open borrow</LinkButton></Step>
          <Step n={3} title="A backer pledges" say={say[3]}><LinkButton variant="ghost" href={target ? `/app/pledge?borrower=${target}` : "/app/pledge"}>Open pledge</LinkButton></Step>
          <Step n={4} title="The contradiction, a 10-second beat" say={say[4]}><LinkButton variant="ghost" href={`/status-truth?tx=${FAILED_BORROWS[0]}`}>Open status-truth</LinkButton></Step>
          <Step n={5} title="Press Rescue" say={say[5]}>
            {!preview ? <Skeleton lines={1} /> : <p className="w-full text-sm">{sentence ?? `Not available right now: ${state.dry?.reason?.body ?? "a rescue is not allowed for this position."}`}</p>}
            <Button disabled={!ready || !account || busy} onClick={() => void press()}>{account ? "Press Rescue" : "Connect the presenter wallet first"}</Button>
            <TxStatus state={tx} />
            {tx.phase === "done" && tx.hash ? <LinkButton variant="ghost" href={`/status-truth?tx=${tx.hash}`}>Show what the chain says</LinkButton> : null}
          </Step>
          <Step n={6} title="The second press is refused" say={say[6]}>
            <p className="text-sm text-dim">Live dry run now: {state.dry ? (state.dry.ok ? "would go through" : state.dry.reason?.body) : "reading"}</p>
          </Step>
          <Step n={7} title="Repay in full, the pledge goes home" say={say[7]}><LinkButton variant="ghost" href="/app/borrow">Repay</LinkButton>{target ? <LinkButton variant="ghost" href={`/rescue/${target}`}>Release</LinkButton> : null}</Step>
          <Step n={8} title="Recompute the census" say={say[8]}><LinkButton variant="ghost" href="/census">Open the census</LinkButton></Step>
        </ol>
      ) : (
        <Card>
          <SheetTitle>Judge try (optional)</SheetTitle>
          <p className="mt-2 text-sm text-dim">If you would like to press Rescue yourself, open the staged position, connect your own wallet, and press. You will need about 0.003 QIE for gas; the button below asks the team's capped gas wallet for 0.03 QIE once. The demo does not depend on you doing this.</p>
          <div className="mt-4 flex flex-wrap gap-3">{target ? <LinkButton href={`/rescue/${target}`}>Open the staged position</LinkButton> : null}</div>
          <div className="mt-4"><DustButton /></div>
        </Card>
      )}

      <Card>
        <SheetTitle>If something fails on the day</SheetTitle>
        <ul className="mt-2 list-disc space-y-2 pl-5 text-sm text-dim">
          <li>The dry run is red: read the sentence in the banner. It says why the chain would refuse. Nothing has been spent.</li>
          <li>The press fails after you sign: the page shows the plain reason and the technical detail. If the chain refused it, nothing changed. Re-check, then press again.</li>
          <li>The position drifted out of range: switch to the spare position below. It is a real position built the same way.</li>
          <li>Everything fails: open the recorded real rescue{RECORDED_TX ? <> (<TxLink hash={RECORDED_TX} />)</> : " (the transaction hash is set at recording time)"}. It is labelled recorded.</li>
        </ul>
        <div className="mt-4 flex flex-wrap items-center gap-3">
          <Button variant="ghost" disabled={!SPARE_BORROWER} onClick={() => setUseSpare((v) => !v)}>{useSpare ? "Back to the main position" : "Switch to the spare position"}</Button>
          {reading ? <HealthPill reading={reading} /> : null}
        </div>
      </Card>
    </div>
  );
}
