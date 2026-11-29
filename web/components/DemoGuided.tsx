// File: web/components/DemoGuided.tsx
// /demo: the PRESENTER-DRIVEN guided run (borrow, pledge, rescue, census, status-truth), run end to end by the team,
// plus a separate OPTIONAL judge-try mode. A judge pressing Rescue on their own phone is a bonus, never a dependency.
// Honesty rules: every state shown is read from chain now; there is no fake-state, force or paste control anywhere.
"use client";

import { useState } from "react";
import { encodeFunctionData, type Address } from "viem";
import { kinVaultAbi } from "@shared/kinvault-abi";
import { ARMED_BORROWER, FAILED_BORROWS, KIN_VAULT, SPARE_BORROWER } from "@/lib/config";
import { formatHealth, formatUsdc, healthNumber, shortAddress } from "@/lib/format";
import { requireVault } from "@/lib/vault";
import { teamLabel } from "@/lib/team";
import { Button, Card, LinkButton, Notice, Pill, Skeleton, TxLink } from "./ui";
import { DustButton } from "./DustButton";
import { TxStatus } from "./TxStatus";
import { useRescueState } from "./useRescueState";
import { useTx } from "./useTx";
import { useWallet } from "./WalletProvider";

const RECORDED_TX = process.env.NEXT_PUBLIC_RECORDED_RESCUE_TX ?? "";

type Mode = "presenter" | "judge";

function Step({ n, title, say, children }: { n: number; title: string; say: string; children: React.ReactNode }) {
  return (
    <li className="rounded-xl border border-line bg-panel p-4">
      <p className="font-serif text-lg">{n}. {title}</p>
      <p className="mt-1 text-sm text-dim">Say: {say}</p>
      <div className="mt-3 flex flex-wrap items-center gap-3">{children}</div>
    </li>
  );
}

export function DemoGuided() {
  const { account } = useWallet();
  const [mode, setMode] = useState<Mode>("presenter");
  const [useSpare, setUseSpare] = useState(false);
  const target: Address | null = useSpare ? SPARE_BORROWER : ARMED_BORROWER;
  const { state, refresh } = useRescueState(target, account);
  const { state: tx, run, reset } = useTx();

  if (!KIN_VAULT) return <Notice tone="warn" title="Not deployed yet">KinVault is not on mainnet yet, so the guided run has nothing to run. It lights up when the address is set.</Notice>;

  const preview = state.preview;
  const ready = Boolean(preview?.allowed && state.dry?.ok);
  const banner = !target ? { tone: "warn" as const, text: "No staged position is configured (NEXT_PUBLIC_ARMED_BORROWER)." }
    : state.loading ? { tone: "info" as const, text: "Reading the chain" }
    : state.error ? { tone: "bad" as const, text: state.error }
    : ready ? { tone: "good" as const, text: `READY: ${teamLabel(target) ?? shortAddress(target)} is under the rescue line (health ${preview ? formatHealth(preview.hf) : "?"}) and the dry run passed. Press when you are on the scene.` }
    : { tone: "warn" as const, text: `NOT READY: ${state.dry?.reason?.body ?? "the position is not under the rescue line."} Use the recovery options below.` };

  async function press() {
    if (!target) return;
    reset();
    if (await run({ to: requireVault(), data: encodeFunctionData({ abi: kinVaultAbi, functionName: "rescue", args: [target] }) })) await refresh();
  }

  return (
    <div className="space-y-6">
      <h1 className="font-serif text-3xl">Demo</h1>
      <div className="flex gap-2" role="group" aria-label="Demo mode">
        <Button variant={mode === "presenter" ? "primary" : "ghost"} aria-pressed={mode === "presenter"} onClick={() => setMode("presenter")}>Presenter guided run</Button>
        <Button variant={mode === "judge" ? "primary" : "ghost"} aria-pressed={mode === "judge"} onClick={() => setMode("judge")}>Judge try (optional)</Button>
      </div>
      <Notice tone={banner.tone} title="State of the staged position">{banner.text}</Notice>
      <p className="text-xs text-dim">The staged wallets are TEAM wallets, labelled. The position was built by real borrowing earlier; no price was moved. Last read {state.readAt ? new Date(state.readAt).toISOString().slice(11, 19) + " UTC" : "n/a"}. <Button variant="ghost" onClick={() => void refresh()}>Re-check now</Button></p>

      {mode === "presenter" ? (
        <ol className="space-y-4">
          <Step n={1} title="The honest census" say="Any stranger can liquidate a borrower at any block. Nobody has been liquidated yet. This page counts everyone, and our wallets are marked TEAM."><LinkButton href="/census">Open the census</LinkButton></Step>
          <Step n={2} title="A guided borrow" say="A fresh wallet holds two QIE and wants dollars. The page caps the loan with room to spare. Each step is checked on chain."><LinkButton href="/app/borrow">Open borrow</LinkButton></Step>
          <Step n={3} title="A backer pledges" say="A backer is bound to exactly one borrower address, with dollars or plain QIE. A pledge turns active only when QIELend itself reports debt."><LinkButton href={target ? `/app/pledge?borrower=${target}` : "/app/pledge"}>Open pledge</LinkButton></Step>
          <Step n={4} title="The contradiction, a 10-second beat" say="This borrow mined with status one. The wallet tool says success, QIELend says failed. The vault never calls that tool."><LinkButton href={`/status-truth?tx=${FAILED_BORROWS[0]}`}>Open status-truth</LinkButton></Step>
          <Step n={5} title="Press Rescue" say="This is the same call any stranger can make. The position, the backer and the caller here are all our own labelled TEAM wallets, so this is a proof of the mechanism, not a customer. The vault repays only what is needed, and the whole press is undone unless QIELend says yes.">
            {preview ? <p className="w-full text-sm">Repay about {formatUsdc(preview.repaid)} QUSDC, health {formatHealth(preview.hf)} to about 1.5, tip {formatUsdc(preview.tip)}.</p> : <Skeleton lines={1} />}
            <Button disabled={!ready || !account || tx.phase === "signing" || tx.phase === "mining"} onClick={() => void press()}>{account ? "Press Rescue" : "Connect the presenter wallet first"}</Button>
            <TxStatus state={tx} />
            {tx.phase === "done" && tx.hash ? <LinkButton variant="ghost" href={`/status-truth?tx=${tx.hash}`}>Show what the chain says</LinkButton> : null}
          </Step>
          <Step n={6} title="The second press is refused" say="Press it again and the vault refuses, because the loan is healthy. There is no function that sends the pledge anywhere else.">
            <p className="text-sm text-dim">Live dry run now: {state.dry ? (state.dry.ok ? "would go through" : state.dry.reason?.body) : "reading"}</p>
          </Step>
          <Step n={7} title="Repay in full, the pledge goes home" say="When the borrower repays, the rest of the pledge returns to the backer and the borrower's record grows by one."><LinkButton href="/app/borrow">Repay</LinkButton>{target ? <LinkButton variant="ghost" href={`/rescue/${target}`}>Release</LinkButton> : null}</Step>
          <Step n={8} title="Recompute the census" say="Recompute it yourself. The external count reads what the chain says."><LinkButton href="/census">Open the census</LinkButton></Step>
        </ol>
      ) : (
        <Card>
          <p className="font-serif text-lg">Judge try (optional)</p>
          <p className="mt-2 text-sm text-dim">If you would like to press Rescue yourself, open the staged position, connect your own wallet, and press. You will need about 0.003 QIE for gas; the button below asks the team's capped gas wallet for 0.03 QIE once. The demo does not depend on you doing this.</p>
          <div className="mt-4 flex flex-wrap gap-3">{target ? <LinkButton href={`/rescue/${target}`}>Open the staged position</LinkButton> : null}</div>
          <div className="mt-4"><DustButton /></div>
        </Card>
      )}

      <Card>
        <p className="font-serif text-lg">If something fails on the day</p>
        <ul className="mt-2 list-disc space-y-2 pl-5 text-sm text-dim">
          <li>The dry run is red: read the sentence in the banner. It says why the chain would refuse. Nothing has been spent.</li>
          <li>The press fails after you sign: the page shows the plain reason and the technical detail. If the chain refused it, nothing changed. Re-check, then press again.</li>
          <li>The position drifted out of range: switch to the spare position below. It is a real position built the same way.</li>
          <li>Everything fails: open the recorded real rescue{RECORDED_TX ? <> (<TxLink hash={RECORDED_TX} />)</> : " (the transaction hash is set at recording time)"}. It is labelled recorded.</li>
        </ul>
        <div className="mt-4 flex flex-wrap items-center gap-3">
          <Button variant="ghost" disabled={!SPARE_BORROWER} onClick={() => setUseSpare((v) => !v)}>{useSpare ? "Back to the main position" : "Switch to the spare position"}</Button>
          {preview ? <Pill tone={healthNumber(preview.hf) < 1.25 ? "warn" : "good"}>health {formatHealth(preview.hf)}</Pill> : null}
        </div>
      </Card>
    </div>
  );
}
