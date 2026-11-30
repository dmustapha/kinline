// File: web/components/RescuePanel.tsx
// The public page for one borrower (C6): health gauge, pledge, exact preview, dry run, Rescue and Release.
// Never says a rescue "saved" a loan. No fake-state or force control exists anywhere. Whether a press is possible
// comes only from the dry run; the gauge states position only (F-7).
"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { encodeFunctionData, type Address } from "viem";
import { kinVaultAbi } from "@shared/kinvault-abi";
import { KIN_VAULT } from "@/lib/config";
import { formatDate, formatHealth, formatUsdc, shortAddress } from "@/lib/format";
import {
  UNREADABLE_COPY, describeParams, endAction, feedSentence, healthReading, pledgeState, requireVault, unreadableCause,
  type GuardView, type Preview, type VaultParams,
} from "@/lib/vault";
import { teamLabel } from "@/lib/team";
import { publicClient } from "@/lib/chain";
import { Button, Card, Details, Notice, Pill, SheetTitle, Skeleton, TxLink } from "./ui";
import { HealthGauge, LedgerRules, type GaugePledge } from "./HealthGauge";
import { DustButton } from "./DustButton";
import { TxStatus } from "./TxStatus";
import { Who } from "./Who";
import { SLOW_TEXT, useSlow } from "./useSlow";
import { useRescueState } from "./useRescueState";
import { useTx } from "./useTx";

interface LedgerRow { caller: string; repaid: string; tip: string; tx: string; borrower: string }

/** The gauge, or the plain reason it is not drawn (F-2, C-4): an unreadable health is never painted as 0. */
export function HealthView({ preview, guard, params, lift = false, pledge = null, receipt = null }: {
  preview: Preview; guard: GuardView | null; params: VaultParams | null; lift?: boolean; pledge?: GaugePledge | null; receipt?: string | null;
}) {
  const reading = healthReading(preview.hf, preview.debt, params?.triggerHf);
  if (reading.kind === "no-loan") {
    return (
      <div>
        {receipt ? <svg aria-hidden="true" viewBox="0 70 640 150" className="block h-auto w-full max-md:hidden">
          <LedgerRules />
          {receipt ? <g><rect x="440" y="160" width="176" height="26" rx="2" className="fill-panel stroke-emerald" strokeWidth="1.25" /><text x="452" y="177" className="gauge-mono fill-emerald">last {receipt}</text></g> : null}
        </svg> : null}
        <p className={receipt ? "mt-3 text-3xl text-text" : "text-3xl text-text"}>This address has no loan on QIELend right now.</p>
        {receipt ? <p className="mt-2 text-base text-emerald md:hidden">Last rescue: {receipt} QUSDC. The receipt is in the ledger below.</p> : null}
        <p className="mt-1 text-sm text-dim">Nothing sits on the ledger. If it borrows again and a backer&apos;s pledge is active, its health is drawn here between the two rules.</p>
      </div>
    );
  }
  if (reading.kind === "unreadable") return <Notice tone="warn" title="Health not shown">{UNREADABLE_COPY[unreadableCause(guard)]}</Notice>;
  const band = params ? { trigger: Number(params.triggerHf) / 1e18, target: Number(params.targetHf) / 1e18 } : {};
  return <HealthGauge hf={reading.value} {...band} lift={lift} pledge={pledge} receipt={receipt} />;
}

function Ledger({ ledger, pendingTx }: { ledger: LedgerRow[] | null; pendingTx: string | null }) {
  const indexing = pendingTx !== null && ledger !== null && !ledger.some((r) => r.tx.toLowerCase() === pendingTx.toLowerCase());
  return (
    <Card>
      <SheetTitle>Rescue ledger for this address</SheetTitle>
      {ledger === null ? <Skeleton lines={2} /> : ledger.length === 0 ? <p className="text-sm text-dim">No rescue has been pressed for this address yet. The first one will be written here with its transaction, like a receipt.</p> : (
        <ul className="divide-y divide-line text-sm">{ledger.map((r) => <li key={r.tx} className="flex flex-wrap items-baseline gap-x-3 gap-y-1 py-3"><span className="stamp text-emerald">Rescued</span><span><Who address={r.caller} /> repaid <span className="font-mono text-text">{formatUsdc(BigInt(r.repaid))}</span> QUSDC, tip <span className="font-mono">{formatUsdc(BigInt(r.tip))}</span></span><span className="ml-auto"><TxLink hash={r.tx} /></span></li>)}</ul>
      )}
      {indexing ? <p className="mt-2 text-xs text-dim">The explorer is still indexing this rescue; it appears here once it catches up. Press Check again in a moment.</p> : null}
    </Card>
  );
}

const PLEDGE_WORDS: Record<string, string> = { none: "No pledge yet", pending: "Pledge waiting for a loan", active: "Pledge active", expired: "Pledge expired" };

function recordWords(rescued: number | bigint, released: number | bigint): string {
  const times = (n: number | bigint) => (Number(n) === 0 ? "never" : Number(n) === 1 ? "once" : `${n} times`);
  return `Rescued ${times(rescued)}, released ${times(released)}`;
}

function rulesLine(params: VaultParams | null): string {
  if (!params) return "Trigger, target, cooldown and tip are read from the vault.";
  const d = describeParams(params);
  return `Trigger ${d.trigger}, target ${d.target}, cooldown ${d.cooldown}, tip ${d.tip} of the repaid amount.`;
}

export function RescuePanel({ borrower }: { borrower: Address }) {
  const { state: tx, run, busy, account, lastBlock } = useTx();
  const { state, refresh } = useRescueState(borrower, account);
  const [ledger, setLedger] = useState<LedgerRow[] | null>(null);
  const [gas, setGas] = useState<bigint | null>(null);
  const [rescueTx, setRescueTx] = useState<string | null>(null);
  const slow = useSlow(state.loading && !state.preview);

  useEffect(() => {
    fetch("/api/census.json").then((r) => r.json()).then((c: { rescues?: LedgerRow[] }) => setLedger((c.rescues ?? []).filter((r) => r.borrower.toLowerCase() === borrower.toLowerCase()))).catch(() => setLedger([]));
  }, [borrower, tx.phase, state.readAt]);

  useEffect(() => {
    if (!account) { setGas(null); return; }
    publicClient.getBalance({ address: account }).then(setGas).catch(() => setGas(null));
  }, [account, tx.phase]);

  if (!KIN_VAULT) return <Notice tone="warn" title="Not deployed yet">KinVault is not on mainnet yet. This page shows live health the moment it is.</Notice>;
  if (state.loading && !state.preview) return <div className="mx-auto max-w-drive space-y-3"><Skeleton lines={5} />{slow ? <p className="text-sm text-dim">{SLOW_TEXT}</p> : null}</div>;
  if (state.error) return <Notice tone="bad" title="Could not read this position">{state.error} <Button variant="ghost" onClick={() => void refresh()}>Retry</Button></Notice>;
  const { preview, pledge, record, dry, dryEnd, guard, params } = state;
  if (!preview || !pledge || !record) return null;

  const now = Math.floor(Date.now() / 1000);
  const pstate = pledgeState(pledge, now);
  const label = teamLabel(borrower);
  const end = endAction(pledge, now, preview.debt === 0n);
  const canPress = preview.allowed && dry?.ok === true;
  const needsGas = account !== null && gas !== null && gas < 3_000_000_000_000_000n;
  const feed = feedSentence(guard);
  const lastRow = ledger?.at(-1);
  const lastRepaid = lastRow ? formatUsdc(BigInt(lastRow.repaid)) : null;

  async function send(fn: "rescue" | "release" | "refund") {
    const hash = await run({ to: requireVault(), data: encodeFunctionData({ abi: kinVaultAbi, functionName: fn, args: [borrower] }) });
    if (!hash) return;
    if (fn === "rescue") setRescueTx(hash);
    await refresh(lastBlock());
  }

  return (
    <div className="space-y-6">
      <div>
        <p className="text-sm text-faint">One loan on QIELend, read live from the chain. Amounts are in QUSDC, QIE&apos;s dollar coin.</p>
        <h1 className="mt-1 text-3xl font-medium">This loan&apos;s line</h1>
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <span className="stamp font-mono text-dim" title={borrower}>{shortAddress(borrower)}</span>
          {label ? <Pill tone="warn">{label}, our own wallet</Pill> : null}
          <Pill tone={pstate === "active" ? "good" : "neutral"}>{PLEDGE_WORDS[pstate] ?? `Pledge ${pstate}`}</Pill>
          <Pill>{recordWords(record.rescued, record.released)}</Pill>
        </div>
      </div>
      <Card plane="plate">
        <div className="mx-auto max-w-4xl">
        <HealthView preview={preview} guard={guard} params={params} lift={preview.allowed}
          pledge={pledge.amount > 0n ? { left: preview.debt > 0n ? Number(pledge.amount) / Number(preview.debt) : 1, active: pstate === "active" } : null}
          receipt={lastRepaid ? `repaid ${lastRepaid}` : null} />
        <div className="mt-6 border-t border-line pt-5">
        {preview.allowed ? (
          <p className="text-xl leading-snug">Repay about {formatUsdc(preview.repaid)} QUSDC to move health from {formatHealth(preview.hf)} to about {params ? describeParams(params).target : "the target"}. Your tip: {formatUsdc(preview.tip)} QUSDC. QIELend must answer yes or everything is undone.</p>
        ) : (
          <p className="text-lg text-dim">{dry?.reason ? dry.reason.body : "A rescue is not available for this address right now."}</p>
        )}
        <div className="mt-5 flex flex-wrap items-center gap-3">
          <Button className="min-h-12 px-6 text-base" disabled={!canPress || busy} onClick={() => void send("rescue")}>{account ? "Press Rescue" : "Connect wallet to press Rescue"}</Button>
          {end === "release" || end === "refund" ? <Button variant="ghost" disabled={dryEnd !== true || busy} onClick={() => void send(end)}>{end === "release" ? "Release the pledge to the backer" : "Refund the expired pledge to the backer"}</Button> : null}
          <Button variant="ghost" onClick={() => void refresh()}>Check again</Button>
        </div>
        {end === "wait" ? <p className="mt-3 text-sm text-dim">This pledge is waiting. It activates once the borrower has a loan, the borrower can decline it, and it returns to the backer if it expires.</p> : null}
        <p className="mt-3 text-sm text-dim">Checked by rehearsing this exact press on the chain {state.readAt ? `at ${new Date(state.readAt).toISOString().slice(11, 19)} UTC` : ""}. The button stays grey unless that rehearsal passes.</p>
        {needsGas ? <div className="mt-4"><Notice tone="warn" title="You need a few cents of QIE for gas"><DustButton /></Notice></div> : null}
        <div className="mt-4"><TxStatus state={tx} /></div>
        {tx.phase === "done" && tx.hash ? <p className="mt-2 text-sm"><Link href={`/status-truth?tx=${tx.hash}`}>See what the chain and the wallet tool each say about this transaction</Link></p> : null}
        </div>
        </div>
      </Card>
      <div className="grid gap-6 lg:grid-cols-12 lg:items-start">
      <Card className="lg:col-span-5">
        <SheetTitle>This loan, in numbers</SheetTitle>
        <dl className="grid grid-cols-2 gap-x-4 gap-y-4 text-sm">
          <div><dt className="text-xs text-faint">Loan</dt><dd className="mt-0.5"><span className="font-mono text-text">{formatUsdc(preview.debt)}</span> QUSDC</dd></div>
          <div><dt className="text-xs text-faint">Pledge</dt><dd className="mt-0.5"><span className="font-mono text-text">{formatUsdc(pledge.amount)}</span> QUSDC</dd></div>
          <div><dt className="text-xs text-faint">Expires</dt><dd>{pledge.amount === 0n ? "n/a" : formatDate(pledge.expiry)}</dd></div>
          <div><dt className="text-xs text-faint">Backer</dt><dd>{pledge.amount === 0n ? "none" : <Who address={pledge.backer} />}</dd></div>
        </dl>
        <Details summary="Technical details">{feed ? <>{feed} </> : null}Health: {preview.priceOk ? formatHealth(preview.hf) : "not shown"}, Kinline's own reading on the lower of feed and pool, not QIELend's own liquidity check. {rulesLine(params)} Contract <a className="inline-flex min-h-11 items-center" href={`https://mainnet.qie.digital/address/${KIN_VAULT}`}>{shortAddress(KIN_VAULT)}</a>.</Details>
      </Card>
      <div className="lg:col-span-7">
      <Ledger ledger={ledger} pendingTx={rescueTx} />
      </div>
      </div>
    </div>
  );
}
