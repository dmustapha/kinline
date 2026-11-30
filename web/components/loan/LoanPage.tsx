// File: web/components/loan/LoanPage.tsx
// /loan/[addr], the product, in the Two Ends layout (concept-3-flow.html): the loan hanging on its cord at its real health,
// the borrower's side with the one true next action for its chain state (loanState.ts), the Rescue press in the gutter,
// the backer seat in place at #back on the right, then the facts, the recorded frames and the Tape.
// Tx logic is the existing hooks (useTx, useRescueState); whether a press is possible comes only from the dry run.
"use client";

import Link from "next/link";
import { useEffect, useState, type ReactNode } from "react";
import { encodeFunctionData, type Address } from "viem";
import { kinVaultAbi } from "@shared/kinvault-abi";
import { KIN_VAULT } from "@/lib/config";
import { publicClient } from "@/lib/chain";
import { formatHealth, formatUsdc, shortAddress } from "@/lib/format";
import { feedSentence, pledgeState, readCap, requireVault } from "@/lib/vault";
import { labelFor, teamLabel } from "@/lib/team";
import { holdFor, ropeFor, type ActionPlateProps, type LoanFloat } from "@/components/harbour";
import { TwoEnds } from "@/components/TwoEnds";
import { Wrap } from "@/components/Shell";
import { Button, Notice, Skeleton } from "@/components/ui";
import { TxStatus } from "@/components/TxStatus";
import { DustButton } from "@/components/DustButton";
import { SLOW_TEXT, useSlow } from "@/components/useSlow";
import { useRescueState } from "@/components/useRescueState";
import { useTx } from "@/components/useTx";
import { useWallet } from "@/components/WalletProvider";
import { BackSeatForm } from "./BackSeatForm";
import { LoanFacts, StampRow } from "./LoanFacts";
import { RecordedFrames } from "./RecordedFrames";
import { BackerHeld, BackerSeat, BorrowerSide, RescueGutter } from "./Sides";
import { WhatsAppLink, useShareLink } from "./ShareAction";
import { copyFor, cooldownLeft, healthValue, loanStateFor, rescueOffReason, targetOf, triggerOf, type LoanReading, type LoanStateKey } from "./loanState";

type VaultCall = "rescue" | "activate" | "release" | "refund" | "declinePending";
const GAS_FLOOR = 3_000_000_000_000_000n;
const SEAT_STATES: LoanStateKey[] = ["no-loan", "unbacked-above", "unbacked-under"];

function useSide(borrower: Address, account: Address | null, stamp: unknown) {
  const [cap, setCap] = useState<bigint | null>(null);
  const [block, setBlock] = useState<number | null>(null);
  const [gas, setGas] = useState<bigint | null>(null);
  useEffect(() => { if (KIN_VAULT) readCap(borrower).then(setCap).catch(() => setCap(null)); }, [borrower, stamp]);
  useEffect(() => { publicClient.getBlockNumber().then((b) => setBlock(Number(b))).catch(() => setBlock(null)); }, [stamp]);
  useEffect(() => {
    if (!account) { setGas(null); return; }
    publicClient.getBalance({ address: account }).then(setGas).catch(() => setGas(null));
  }, [account, stamp]);
  return { cap, block, gas };
}

function floatFor(borrower: string, r: LoanReading, key: LoanStateKey): LoanFloat {
  const pstate = pledgeState(r.pledge, r.nowSeconds);
  const active = pstate === "active";
  const left = cooldownLeft(r.pledge, r.params, r.nowSeconds);
  const cooldown = r.params ? Number(r.params.cooldown) : 3600;
  return {
    address: borrower,
    hf: healthValue(r.preview, r.params),
    rope: ropeFor(pstate, { rescuedBefore: r.pledge.lastRescue > 0, released: pstate === "none" && r.record.released > 0 && key === "no-loan" }),
    pledgeLeft: r.pledge.amount > 0n ? formatUsdc(r.pledge.amount) : undefined,
    hold: active ? holdFor({ dryOk: key === "armed", cooldownSecondsLeft: left }) : undefined,
    cooldownFraction: left > 0 ? 1 - left / cooldown : undefined,
    team: teamLabel(borrower),
  };
}

function drawingLabel(borrower: string, f: LoanFloat, key: LoanStateKey): string {
  const where = f.hf === null ? "with no health shown" : `at health ${f.hf.toFixed(2)}, ${f.hf < 1 ? "under the water" : f.hf < 1.25 ? "under the 1.25 rescue line" : "above the 1.25 rescue line"}`;
  const rope = { none: "no backer's rope tied on", pending: "a backer's rope tied on but slack", active: "a backer's rope pulled taut", spent: "a backer's rope, partly spent", expired: "an expired rope", released: "the rope coiled back on the pier" }[f.rope];
  return `The loan ${shortAddress(borrower)} floats ${where}, with ${rope}.${key === "armed" ? " The Rescue hand-hold is lit." : ""}`;
}

export function LoanPage({ borrower, tape }: { borrower: Address; tape: ReactNode }) {
  const { state: tx, run, busy, account, lastBlock } = useTx();
  const { wrongChain } = useWallet();
  const { state, refresh } = useRescueState(borrower, account);
  const side = useSide(borrower, account, state.readAt ?? tx.phase);
  const slow = useSlow(state.loading && !state.preview);
  const share = useShareLink(borrower);

  if (!KIN_VAULT) return <Wrap className="py-16"><Notice tone="warn" title="Not deployed yet">KinVault is not on mainnet yet. This page shows live health the moment it is.</Notice></Wrap>;
  if (state.error) return <Wrap className="py-16"><Notice tone="bad" title="Could not read this loan">{state.error} <Button variant="ghost" onClick={() => void refresh()}>Check again</Button></Notice></Wrap>;
  const { preview, pledge, record } = state;
  if (!preview || !pledge || !record) return <Wrap className="reserve-page py-16"><Skeleton lines={6} />{slow ? <p className="mt-3 text-sm text-dim">{SLOW_TEXT}</p> : null}</Wrap>;

  const reading: LoanReading = { preview, pledge, record, params: state.params, guard: state.guard, dry: state.dry, nowSeconds: Math.floor(Date.now() / 1000) };
  const key = loanStateFor(reading);
  const float = floatFor(borrower, reading, key);
  const isBorrower = Boolean(account && account.toLowerCase() === borrower.toLowerCase());

  async function send(fn: VaultCall) {
    const args = fn === "declinePending" ? [] : [borrower];
    const hash = await run({ to: requireVault(), data: encodeFunctionData({ abi: kinVaultAbi, functionName: fn, args } as never) });
    if (hash) await refresh(lastBlock());
  }

  const plate = plateFor(key, reading, { isBorrower, dryEnd: state.dryEnd, busy, send, share });
  const checked = state.readAt ? `Checked by rehearsing this exact press on the chain at ${new Date(state.readAt).toISOString().slice(11, 19)} UTC. The button stays grey unless that rehearsal passes.` : undefined;
  const needsGas = account !== null && side.gas !== null && side.gas < GAS_FLOOR && key !== "no-loan";
  const feed = feedSentence(state.guard);

  const pstate = pledgeState(pledge, reading.nowSeconds);
  const backerEnd = pledge.amount > 0n ? { short: labelFor(pledge.backer) } : null;
  return (
    <>
      <div className="ground-dip pb-16 pt-6">
        <Wrap>
          <StampRow borrower={borrower} pstate={pstate} block={side.block} />
        </Wrap>
        <div className="mt-2">
          <TwoEnds hf={float.hf} borrower={{ short: labelFor(borrower) }} backer={backerEnd}
            pledge={backerEnd ? formatUsdc(pledge.amount) : null} after={key === "armed" ? targetOf(state.params) : null}
            afterLabel={key === "armed" ? `about ${targetOf(state.params).toFixed(2)} after one press` : undefined} label={drawingLabel(borrower, float, key)} />
        </div>
        <Wrap className="ends-three relative mt-2 gap-y-12">
          <BorrowerSide plate={plate}>
            <PlateFooter tx={tx} borrower={borrower} invite={plate.secondary?.label === share.label} needsGas={needsGas} wrongChain={wrongChain} hasAccount={account !== null} onCheck={() => void refresh()} actionable={Boolean(plate.primary?.onClick || plate.rescue.state === "lit")} />
          </BorrowerSide>
          <RescueGutter rescue={plate.rescue} checked={plate.rescue.state === "hidden" ? undefined : checked} />
          <div className="lg:px-2">
            {SEAT_STATES.includes(key) ? (
              <BackerSeat>
                <BackSeatForm borrower={borrower} pledge={pledge} cap={side.cap} minPledge={state.params?.minPledge ?? null} onConfirmed={(b) => void refresh(b)} />
              </BackerSeat>
            ) : <BackerHeld pledge={pledge} pstate={pstate} />}
          </div>
        </Wrap>
        <Wrap>
          <LoanFacts preview={preview} pledge={pledge} record={record} cap={side.cap} guard={state.guard} params={state.params} />
          <details className="mt-4 text-sm">
            <summary>How the health number is read</summary>
            <div className="mt-1 max-w-prose border-l border-line pl-4 text-dim">Kinline&apos;s own reading: QIE collateral against dollar debt on QIELend, priced at the lower of the oracle feed and the QIEDEX pool, not QIELend&apos;s own liquidity check. {feed ?? ""} Health today: {preview.priceOk && preview.debt > 0n ? formatHealth(preview.hf) : "not shown"}.</div>
          </details>
        </Wrap>
      </div>
      <Wrap>
        <RecordedFrames />
        <section aria-labelledby="record-title" className="mb-8 mt-24 grid gap-10 lg:grid-cols-12 lg:items-start">
          <div className="lg:col-span-5">
            <h2 id="record-title" className="text-3xl text-text">This loan&apos;s record</h2>
            <p className="mt-3.5 max-w-prose text-dim">Every pledge, rescue and release for this address, read from the chain&apos;s own event logs. We never draw a health history: the chain does not keep one.</p>
          </div>
          <div className="lg:col-span-7">{tape}</div>
        </section>
      </Wrap>
    </>
  );
}

function PlateFooter({ tx, borrower, invite, needsGas, wrongChain, hasAccount, onCheck, actionable }: {
  tx: ReturnType<typeof useTx>["state"]; borrower: string; invite: boolean; needsGas: boolean; wrongChain: boolean; hasAccount: boolean; onCheck: () => void; actionable: boolean;
}) {
  return (
    <div className="mt-5 space-y-3">
      {actionable && !hasAccount ? <p className="text-sm text-dim">Your wallet opens when you press. Anyone can press; it does not have to be your loan.</p> : null}
      {wrongChain ? <Notice tone="warn" title="Your wallet is on another network">Pressing asks it to switch to QIE Mainnet first. Nothing is sent until it does.</Notice> : null}
      {needsGas ? <Notice tone="warn" title="You need a few cents of QIE for gas"><DustButton /></Notice> : null}
      <TxStatus state={tx} />
      {tx.phase === "done" && tx.hash ? <p className="text-sm"><Link href={`/evidence?tx=${tx.hash}#status-truth`}>See what the chain and the wallet tool each say about this transaction</Link></p> : null}
      <div className="flex flex-wrap items-center gap-x-6">
        {invite ? <WhatsAppLink borrower={borrower} /> : null}
        <button type="button" className="inline-flex min-h-11 items-center text-sm text-dim underline decoration-line-strong underline-offset-4 hover:text-text" onClick={onCheck}>Check again</button>
      </div>
    </div>
  );
}

interface PlateCtx { share: { label: string; copy: () => Promise<void> }; isBorrower: boolean; dryEnd: boolean | null; busy: boolean; send: (fn: VaultCall) => Promise<void> }

/** The plate for one state: the sentence, one primary (or none), one secondary, and the Rescue press lit or off. */
function plateFor(key: LoanStateKey, r: LoanReading, c: PlateCtx): Omit<ActionPlateProps, "checked" | "children"> {
  const copy = copyFor(key, r);
  const sentence = <>{copy.lead}{copy.turn ? <> <em>{copy.turn}</em></> : null}</>;
  const share = { label: c.share.label, onClick: () => void c.share.copy() };
  const decline = { label: "Decline this pledge", onClick: () => void c.send("declinePending"), disabled: c.busy };
  const activePledge = ["watch", "armed", "refused", "cooldown", "healthy-after", "pending"].includes(key);
  const secondary = c.isBorrower && activePledge ? decline : share;
  const off = rescueOffReason(key, r);
  const base = { where: "Today, for this loan", sentence, detail: copy.detail, secondary };
  switch (key) {
    case "no-loan": return { ...base, secondary: { label: "Back it anyway (waits 7 days)", href: "#back" }, rescue: { state: "hidden" } };
    case "unbacked-above": return { ...base, primary: { label: "Back this loan", href: "#back" }, rescue: { state: "hidden" } };
    case "unbacked-under": return { ...base, primary: { label: "Back this loan", href: "#back" }, rescue: { state: "off", reason: off } };
    case "pending": return { ...base, primary: r.preview.debt > 0n ? { label: "Activate this pledge", onClick: () => void c.send("activate"), disabled: c.busy } : undefined, rescue: { state: "off", reason: off } };
    case "armed": return { ...base, rescue: { state: "lit", preview: previewLine(r), onPress: () => void c.send("rescue") } };
    case "release": return { ...base, secondary: undefined, primary: { label: "Release the pledge to the backer", onClick: () => void c.send("release"), disabled: c.dryEnd !== true || c.busy }, rescue: { state: "hidden" } };
    case "refund": return { ...base, secondary: undefined, primary: { label: "Refund the expired pledge to the backer", onClick: () => void c.send("refund"), disabled: c.dryEnd !== true || c.busy }, rescue: { state: "hidden" } };
    case "expired-open": case "unreadable": return { ...base, secondary: undefined, rescue: { state: "hidden" } };
    default: return { ...base, rescue: { state: "off", reason: off ?? undefined } };
  }
}

function previewLine(r: LoanReading): string {
  const target = targetOf(r.params);
  return `Repay about ${formatUsdc(r.preview.repaid)} dollars to move health from ${formatHealth(r.preview.hf)} to about ${target}. Your tip: ${formatUsdc(r.preview.tip)}.`;
}
