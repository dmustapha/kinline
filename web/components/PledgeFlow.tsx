// File: web/components/PledgeFlow.tsx
// Backer flow (C5): read the borrower with no wallet, choose QUSDC or QIE, dry run, sign. Also activate, refund, decline.
// A QUSDC pledge is pre-checked against the vault's own rules BEFORE the approve is signed (F-10), and the approve plus
// the pledge hold one in-flight slot, so a double tap cannot pledge twice (F-4).
"use client";

import { useCallback, useEffect, useRef, useState, type CSSProperties } from "react";
import { encodeFunctionData, isAddress, type Address } from "viem";
import { kinVaultAbi } from "@shared/kinvault-abi";
import { OFFICIAL, publicClient } from "@/lib/chain";
import { KIN_VAULT, MIN_PLEDGE_QUSDC } from "@/lib/config";
import { erc20Abi } from "@/lib/abis";
import { explainError } from "@/lib/errors";
import { formatDate, formatUsdc, validateAmount } from "@/lib/format";
import {
  healthCell, pledgeState, precheckPledge, readCap, readDebt, readGuard, readParamsOnce, readPledge, readPreview, readRecord, requireVault,
  type GuardView, type PledgeView, type Preview, type RecordView,
} from "@/lib/vault";
import { labelFor, teamLabel } from "@/lib/team";
import { Button, Card, Details, Field, Notice, PageHead, Pill, SheetTitle, Skeleton, inputClass } from "./ui";
import { TxStatus } from "./TxStatus";
import { HealthView } from "./RescuePanel";
import { Who } from "./Who";
import { createLatestGate } from "./async-guards";
import { useTx, type RunOne } from "./useTx";
import { useWallet } from "./WalletProvider";

interface Summary { borrower: Address; debt: bigint; cap: bigint; pledge: PledgeView; record: RecordView; preview: Preview | null; guard: GuardView | null; minPledge: bigint | null }

async function readSummary(borrower: Address): Promise<Summary> {
  const [debt, cap, pledge, record, preview, guard, params] = await Promise.all([
    readDebt(borrower), readCap(borrower), readPledge(borrower), readRecord(borrower), readPreview(borrower).catch(() => null), readGuard(), readParamsOnce().catch(() => null),
  ]);
  return { borrower, debt, cap, pledge, record, preview, guard, minPledge: params?.minPledge ?? null };
}

/** Approve (only if needed) then pledge, inside one in-flight slot. */
async function approveThenPledge(one: RunOne, account: Address | null, borrower: Address, raw: bigint) {
  const allowance = account ? await publicClient.readContract({ address: OFFICIAL.QUSDC, abi: erc20Abi, functionName: "allowance", args: [account, requireVault()] }) : 0n;
  if (allowance < raw && !(await one({ to: OFFICIAL.QUSDC, data: encodeFunctionData({ abi: erc20Abi, functionName: "approve", args: [requireVault(), raw] }) }))) return null;
  return one({ to: requireVault(), data: encodeFunctionData({ abi: kinVaultAbi, functionName: "pledgeQUSDC", args: [borrower, raw] }) });
}

function SummaryTable({ summary, label, pstate }: { summary: Summary; label: string | null; pstate: string }) {
  return (
    <dl className="mt-6 grid grid-cols-2 gap-x-4 gap-y-4 border-t border-line pt-5 text-sm sm:grid-cols-4">
      <div><dt className="text-xs text-faint">Their loan</dt><dd className="mt-0.5"><span className="font-mono text-text">{formatUsdc(summary.debt)}</span> QUSDC</dd></div>
      <div><dt className="text-xs text-faint">Health</dt><dd className="mt-0.5 text-text">{healthCell(summary.preview, summary.guard)}</dd></div>
      <div><dt className="text-xs text-faint">Pledge limit</dt><dd className="mt-0.5"><span className="font-mono text-text">{formatUsdc(summary.cap)}</span> QUSDC</dd></div>
      <div><dt className="text-xs text-faint">Track record</dt><dd>{summary.record.rescued} rescued, {summary.record.released} released</dd></div>
      <div className="col-span-2 flex flex-wrap gap-2 sm:col-span-4">
        <Pill tone={pstate === "active" ? "good" : pstate === "pending" ? "info" : "neutral"}>{({ none: "No pledge yet", pending: "Pledge waiting for a loan", active: "Pledge active", expired: "Pledge expired" } as Record<string, string>)[pstate] ?? pstate}</Pill></div>
    </dl>
  );
}

/** The pledge tag the backer is about to hang, filled to the amount typed against this borrower's pledge limit. It shows
 * the visitor's own input, never chain data. */
function GiftWeight({ fill, belowMin, minText }: { fill: number; belowMin?: boolean; minText?: string }) {
  const level = Math.min(1, Math.max(0.04, fill));
  return (
    <div className="mb-4 flex items-center gap-4">
      <svg aria-hidden="true" viewBox="0 0 84 108" className="h-20 w-auto shrink-0">
        <path d="M34 8 H50 L64 22 V96 Q64 100 60 100 H24 Q20 100 20 96 V22 Z" className="fill-amber/10 stroke-amber" strokeWidth="1.5" />
        <path d="M34 8 H50 L64 22 V96 Q64 100 60 100 H24 Q20 100 20 96 V22 Z" className="gauge-reserve fill-amber" style={{ "--left": String(level) } as CSSProperties} />
        <circle cx="42" cy="20" r="3.5" className="fill-ink stroke-amber" strokeWidth="1.25" />
      </svg>
      <p className="text-sm text-dim">Your gift fills <span className="text-text">{Math.round(Math.min(1, fill) * 100)} percent</span> of this borrower&apos;s pledge limit.{fill > 1 ? " That is over the limit; the vault would refuse it." : ""}{belowMin ? ` That is below the smallest pledge of ${minText} QUSDC; the vault would refuse it.` : ""}</p>
    </div>
  );
}

export function PledgeFlow({ initialBorrower }: { initialBorrower: string }) {
  const { account } = useWallet();
  const { state, run, runExclusive, busy } = useTx();
  const [borrowerText, setBorrowerText] = useState(initialBorrower);
  const [asset, setAsset] = useState<"QUSDC" | "QIE">("QUSDC");
  const [editing, setEditing] = useState(!isAddress(initialBorrower));
  const [amountText, setAmountText] = useState("0.10");
  const [summary, setSummary] = useState<Summary | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [giftAck, setGiftAck] = useState(false);
  const [refusal, setRefusal] = useState<{ title: string; body: string } | null>(null);
  const gate = useRef(createLatestGate());

  const borrower = isAddress(borrowerText) ? (borrowerText as Address) : null;

  // A new borrower or asset starts clean: no previous summary, no carried-over gift acknowledgement (F-12).
  useEffect(() => { setSummary(null); setLoadError(null); setGiftAck(false); setRefusal(null); }, [borrower]);
  useEffect(() => { setGiftAck(false); setRefusal(null); }, [asset]);

  const refresh = useCallback(async () => {
    const ticket = gate.current.begin();
    if (!borrower || !KIN_VAULT) return;
    setLoadError(null);
    try {
      const next = await readSummary(borrower);
      if (gate.current.isCurrent(ticket)) setSummary(next);
    } catch (err) {
      if (gate.current.isCurrent(ticket)) setLoadError(explainError(err).body);
    }
  }, [borrower]);

  useEffect(() => { void refresh(); }, [refresh]);

  if (!KIN_VAULT) return <Notice tone="warn" title="Not deployed yet">KinVault is not on mainnet yet, so there is nothing to pledge into. This page will work as soon as the address is set.</Notice>;

  const now = Math.floor(Date.now() / 1000);
  const current = summary && borrower && summary.borrower === borrower ? summary : null;
  const pstate = current ? pledgeState(current.pledge, now) : "none";
  const isBorrower = Boolean(account && borrower && account.toLowerCase() === borrower.toLowerCase());
  const label = borrower ? teamLabel(borrower) : null;
  const amount = validateAmount(amountText, asset === "QIE" ? 18 : 6);
  const minText = current?.minPledge != null ? formatUsdc(current.minPledge) : MIN_PLEDGE_QUSDC;

  async function after(hash: unknown) { if (hash) await refresh(); }

  async function onPledge() {
    if (!borrower || !giftAck || !current || !amount.ok) return;
    setRefusal(null);
    if (asset === "QIE") {
      await after(await run({ to: requireVault(), data: encodeFunctionData({ abi: kinVaultAbi, functionName: "pledgeQIE", args: [borrower] }), value: amount.raw }));
      return;
    }
    const refused = precheckPledge({ cap: current.cap, minPledge: current.minPledge ?? 0n, pledge: current.pledge }, amount.raw, account);
    if (refused) { setRefusal(refused); return; }
    const raw = amount.raw;
    await after(await runExclusive((one) => approveThenPledge(one, account, borrower, raw)));
  }

  async function call(name: "activate" | "refund" | "release") {
    if (!borrower) return;
    await after(await run({ to: requireVault(), data: encodeFunctionData({ abi: kinVaultAbi, functionName: name, args: [borrower] }) }));
  }

  async function onDecline() {
    await after(await run({ to: requireVault(), data: encodeFunctionData({ abi: kinVaultAbi, functionName: "declinePending" }) }));
  }

  return (
    <div className="space-y-6">
      <PageHead compact title="Back one person's loan" lede="Your pledge is a gift that can only repay this one person's QIELend loan. If it is not needed, it comes back to you. Amounts are in QUSDC, QIE's dollar coin." />
      <div className="space-y-6">
      <Card plane="plate">
        {editing || !borrower ? (
          <Field label="Borrower's address" hint="from their share link">
            <input className={inputClass} value={borrowerText} onChange={(e) => setBorrowerText(e.target.value.trim())} />
          </Field>
        ) : (
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-lg text-dim">You are backing <span className="text-text"><Who address={borrower} /></span></p>
            <Button variant="ghost" className="text-xs" onClick={() => setEditing(true)}>Change</Button>
          </div>
        )}
        {current?.preview ? <div className="mt-5"><HealthView preview={current.preview} guard={current.guard} params={null} pledge={current.pledge.amount > 0n ? { left: current.debt > 0n ? Number(current.pledge.amount) / Number(current.debt) : 1, active: pstate === "active" } : null} /></div> : null}
        {borrowerText && !borrower ? <p className="mt-2 text-sm text-garnet">That is not a valid address.</p> : null}
        {borrower && !current && !loadError ? <div className="reserve-page mt-4"><Skeleton lines={3} /></div> : null}
        {loadError ? <div className="mt-4"><Notice tone="bad" title="Could not read this borrower">{loadError}</Notice></div> : null}
        {current ? <SummaryTable summary={current} label={label} pstate={pstate} /> : null}
      </Card>
      <div className="mx-auto max-w-drive space-y-6">

      {current && current.pledge.amount === 0n ? (
        <Card>
          <SheetTitle>Your pledge</SheetTitle>
          <div className="well inline-flex gap-1 p-1" role="group" aria-label="Pledge asset">
            {(["QUSDC", "QIE"] as const).map((a) => <button type="button" key={a} className="btn seg" onClick={() => setAsset(a)} aria-pressed={asset === a}>{a === "QUSDC" ? "Dollars" : "QIE"}</button>)}
          </div>
          <div className="mt-5"><Field label={asset === "QUSDC" ? "Amount in dollars (QUSDC)" : "Amount in QIE"} hint={asset === "QUSDC" ? `smallest ${minText}` : "swapped to dollars behind a price floor"}>
            <input className={inputClass} inputMode="decimal" value={amountText} aria-invalid={!amount.ok} aria-describedby="amount-msg" onChange={(e) => { setAmountText(e.target.value); setRefusal(null); }} />
          </Field></div>
          <p id="amount-msg" className="mt-2 min-h-5 text-sm text-garnet" aria-live="polite">{amount.ok ? "" : amount.message}</p>
          {asset === "QUSDC" && amount.ok && current.cap > 0n ? <GiftWeight fill={Number(amount.raw) / Number(current.cap)} belowMin={current.minPledge != null && amount.raw < current.minPledge} minText={minText} /> : null}
          <Notice tone="warn" title="Read this first">If a rescue fires, your pledge is spent paying down their loan and does not come back. What is not spent returns to you after the loan is repaid or the pledge expires. It earns nothing.</Notice>
          <div className="mt-5">
            <label className="mb-4 flex min-h-11 cursor-pointer items-start gap-3 rounded-lg border border-amber/50 bg-amber/5 px-4 py-3 text-base text-text transition-colors hover:border-amber">
              <input type="checkbox" className="mt-1 size-5 shrink-0 accent-amber" checked={giftAck} onChange={(e) => setGiftAck(e.target.checked)} />
              <span>I understand this is a gift, not a loan or a deposit. I have no claim on their collateral, and they may never repay.</span>
            </label>
            <Button className="min-h-12 px-6 text-base" disabled={!giftAck || !amount.ok || busy} onClick={() => void onPledge()}>{account ? "Pledge" : "Connect wallet to pledge"}</Button>
          </div>
          {refusal ? <div className="mt-4"><Notice tone="bad" title={refusal.title}>{refusal.body} Nothing was sent; your wallet was not opened.</Notice></div> : null}
          {asset === "QIE" ? <Details summary="How the QIE swap is protected">The vault swaps your QIE to dollars on QIEDEX and refuses any price worse than the lower of the oracle feed and the pool, minus 2 percent. If the market moved, nothing is taken.</Details> : null}
        </Card>
      ) : null}

      {current && current.pledge.amount > 0n ? (
        <Card>
          <SheetTitle>The pledge on this loan</SheetTitle>
          <p className="text-base text-dim">Pledge of {formatUsdc(current.pledge.amount)} QUSDC by <Who address={current.pledge.backer} />, {pstate === "expired" ? "expired" : `expires ${formatDate(current.pledge.expiry)}`}.</p>
          <div className="mt-4 flex flex-wrap gap-3">
            {pstate === "pending" ? <Button disabled={busy} onClick={() => void call("activate")}>Activate (needs a live loan)</Button> : null}
            {pstate === "active" && current.debt === 0n ? <Button disabled={busy} onClick={() => void call("release")}>Release (loan repaid, pledge goes home)</Button> : null}
            {pstate === "expired" ? <Button variant="ghost" disabled={busy} onClick={() => void call("refund")}>Refund to the backer</Button> : null}
            {isBorrower && (pstate === "pending" || pstate === "active") ? <Button variant="ghost" disabled={busy} onClick={() => void onDecline()}>Decline this pledge</Button> : null}
          </div>
          {pstate === "active" && current.debt > 0n ? <p className="mt-2 text-xs text-dim">The pledge is active. It can be released once the loan is repaid in full, or refunded to the backer after it expires.</p> : null}
          {isBorrower && (pstate === "pending" || pstate === "active") ? <p className="mt-2 text-xs text-dim">Only you, the borrower, can decline. Whatever has not been spent goes back to the backer.</p> : null}
        </Card>
      ) : null}
      <TxStatus state={state} />
      </div>
      </div>
    </div>
  );
}
