// File: web/components/RescuePanel.tsx
// The public page for one borrower (C6): health gauge, pledge, exact preview, dry run, Rescue and Release.
// Never says a rescue "saved" a loan. No fake-state or force control exists anywhere.
"use client";

import { useEffect, useState } from "react";
import { encodeFunctionData, type Address } from "viem";
import { kinVaultAbi } from "@shared/kinvault-abi";
import { KIN_VAULT } from "@/lib/config";
import { formatDate, formatHealth, formatUsdc, healthNumber, shortAddress } from "@/lib/format";
import { describeParams, endAction, pledgeState, readParams, requireVault, type VaultParams } from "@/lib/vault";
import { teamLabel } from "@/lib/team";
import { publicClient } from "@/lib/chain";
import { Button, Card, Details, Notice, Pill, Skeleton, TxLink } from "./ui";
import { HealthGauge } from "./HealthGauge";
import { DustButton } from "./DustButton";
import { TxStatus } from "./TxStatus";
import { useRescueState } from "./useRescueState";
import { useTx } from "./useTx";

interface LedgerRow { caller: string; repaid: string; tip: string; tx: string; borrower: string }

export function RescuePanel({ borrower }: { borrower: Address }) {
  const { state: tx, run, reset, account } = useTx();
  const { state, refresh } = useRescueState(borrower, account);
  const [ledger, setLedger] = useState<LedgerRow[] | null>(null);
  const [gas, setGas] = useState<bigint | null>(null);
  const [params, setParams] = useState<VaultParams | null>(null);

  useEffect(() => { if (KIN_VAULT) readParams().then(setParams).catch(() => setParams(null)); }, []);

  useEffect(() => {
    fetch("/api/census.json").then((r) => r.json()).then((c: { rescues?: LedgerRow[] }) => setLedger((c.rescues ?? []).filter((r) => r.borrower.toLowerCase() === borrower.toLowerCase()))).catch(() => setLedger([]));
  }, [borrower, tx.phase]);

  useEffect(() => {
    if (!account) { setGas(null); return; }
    publicClient.getBalance({ address: account }).then(setGas).catch(() => setGas(null));
  }, [account, tx.phase]);

  if (!KIN_VAULT) return <Notice tone="warn" title="Not deployed yet">KinVault is not on mainnet yet. This page shows live health the moment it is.</Notice>;
  if (state.loading && !state.preview) return <Skeleton lines={5} />;
  if (state.error) return <Notice tone="bad" title="Could not read this position">{state.error} <Button variant="ghost" onClick={() => void refresh()}>Retry</Button></Notice>;
  const { preview, pledge, record, dry, dryEnd } = state;
  if (!preview || !pledge || !record) return null;

  const now = Math.floor(Date.now() / 1000);
  const pstate = pledgeState(pledge, now);
  const label = teamLabel(borrower);
  const hf = healthNumber(preview.hf);
  const noDebt = preview.debt === 0n;
  const end = endAction(pledge, now, noDebt);
  const canPress = preview.allowed && dry?.ok === true;
  const needsGas = account !== null && gas !== null && gas < 3_000_000_000_000_000n;

  async function onRescue() { reset(); if (await run({ to: requireVault(), data: encodeFunctionData({ abi: kinVaultAbi, functionName: "rescue", args: [borrower] }) })) await refresh(); }
  async function onEnd(fn: "release" | "refund") { reset(); if (await run({ to: requireVault(), data: encodeFunctionData({ abi: kinVaultAbi, functionName: fn, args: [borrower] }) })) await refresh(); }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-serif text-3xl">Loan of {shortAddress(borrower)}</h1>
        <div className="mt-2 flex flex-wrap gap-2">
          {label ? <Pill tone="warn">{label}: TEAM-owned</Pill> : null}
          <Pill tone={pstate === "active" ? "good" : "neutral"}>pledge: {pstate}</Pill>
          <Pill>record: {record.rescued} rescued, {record.released} released</Pill>
        </div>
      </div>
      <Card>
        {noDebt ? <p className="text-dim">This address has no loan on QIELend right now.</p> : <HealthGauge hf={hf} />}
        <dl className="mt-4 grid grid-cols-2 gap-3 text-sm sm:grid-cols-4">
          <div><dt className="text-dim">Loan</dt><dd>{formatUsdc(preview.debt)} QUSDC</dd></div>
          <div><dt className="text-dim">Pledge</dt><dd>{formatUsdc(pledge.amount)} QUSDC</dd></div>
          <div><dt className="text-dim">Expires</dt><dd>{pledge.amount === 0n ? "n/a" : formatDate(pledge.expiry)}</dd></div>
          <div><dt className="text-dim">Backer</dt><dd>{pledge.amount === 0n ? "none" : shortAddress(pledge.backer)}</dd></div>
        </dl>
      </Card>
      <Card>
        {preview.allowed ? (
          <p className="font-serif text-xl leading-snug">Repay about {formatUsdc(preview.repaid)} QUSDC to move health from {formatHealth(preview.hf)} to about {params ? describeParams(params).target : "the target"}. Your tip: {formatUsdc(preview.tip)} QUSDC. QIELend must answer yes or everything is undone.</p>
        ) : (
          <p className="text-dim">{dry?.reason ? dry.reason.body : "A rescue is not available for this address right now."}</p>
        )}
        <div className="mt-4 flex flex-wrap items-center gap-3">
          <Button disabled={!canPress || tx.phase === "signing" || tx.phase === "mining"} onClick={() => void onRescue()}>{account ? "Press Rescue" : "Connect wallet to press Rescue"}</Button>
          {end === "release" || end === "refund" ? <Button variant="ghost" disabled={dryEnd !== true || tx.phase === "signing" || tx.phase === "mining"} onClick={() => void onEnd(end)}>{end === "release" ? "Release the pledge to the backer" : "Refund the expired pledge to the backer"}</Button> : null}
          <Button variant="ghost" onClick={() => void refresh()}>Check again</Button>
        </div>
        {end === "wait" ? <p className="mt-3 text-sm text-dim">This pledge is waiting. It activates once the borrower has a loan, the borrower can decline it, and it returns to the backer if it expires.</p> : null}
        <p className="mt-2 text-xs text-dim">Checked by a dry run of the real call {state.readAt ? `at ${new Date(state.readAt).toISOString().slice(11, 19)} UTC` : ""}. The button stays grey unless that dry run passes.</p>
        {needsGas ? <div className="mt-4"><Notice tone="warn" title="You need a few cents of QIE for gas"><DustButton /></Notice></div> : null}
        <div className="mt-4"><TxStatus state={tx} /></div>
        {tx.phase === "done" && tx.hash ? <p className="mt-2 text-sm"><a href={`/status-truth?tx=${tx.hash}`}>See what the chain and the wallet tool each say about this transaction</a></p> : null}
        <Details summary="Technical details">Health: {formatHealth(preview.hf)}, read on the lower of feed and pool. {params ? (() => { const d = describeParams(params); return `Trigger ${d.trigger}, target ${d.target}, cooldown ${d.cooldown}, tip ${d.tip} of the repaid amount.`; })() : "Trigger, target, cooldown and tip are read from the vault."} Contract <a href={`https://mainnet.qie.digital/address/${KIN_VAULT}`}>{shortAddress(KIN_VAULT)}</a>.</Details>
      </Card>
      <Card>
        <p className="font-serif text-lg">Rescue ledger for this address</p>
        {ledger === null ? <Skeleton lines={2} /> : ledger.length === 0 ? <p className="mt-2 text-sm text-dim">No rescue has been pressed for this address yet.</p> : (
          <ul className="mt-2 space-y-1 text-sm">{ledger.map((r) => <li key={r.tx}>{shortAddress(r.caller)} repaid {formatUsdc(BigInt(r.repaid))} QUSDC, tip {formatUsdc(BigInt(r.tip))} <TxLink hash={r.tx} /></li>)}</ul>
        )}
      </Card>
    </div>
  );
}
