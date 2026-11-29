// File: web/components/PledgeFlow.tsx
// Backer flow (C5): read the borrower with no wallet, choose QUSDC or QIE, dry run, sign. Also activate, refund, decline.
"use client";

import { useCallback, useEffect, useState } from "react";
import { encodeFunctionData, isAddress, parseEther, type Address } from "viem";
import { kinVaultAbi } from "@shared/kinvault-abi";
import { OFFICIAL, publicClient } from "@/lib/chain";
import { KIN_VAULT } from "@/lib/config";
import { erc20Abi } from "@/lib/abis";
import { explainError } from "@/lib/errors";
import { formatDate, formatHealth, formatUsdc, parseUnitsSafe, shortAddress } from "@/lib/format";
import { pledgeState, readCap, readDebt, readPledge, readPreview, readRecord, requireVault, type PledgeView, type Preview, type RecordView } from "@/lib/vault";
import { teamLabel } from "@/lib/team";
import { Button, Card, Details, Field, Notice, Pill, Skeleton, inputClass } from "./ui";
import { TxStatus } from "./TxStatus";
import { useTx } from "./useTx";
import { useWallet } from "./WalletProvider";

interface Summary { debt: bigint; cap: bigint; pledge: PledgeView; record: RecordView; preview: Preview | null }

export function PledgeFlow({ initialBorrower }: { initialBorrower: string }) {
  const { account } = useWallet();
  const { state, run, reset } = useTx();
  const [borrowerText, setBorrowerText] = useState(initialBorrower);
  const [asset, setAsset] = useState<"QUSDC" | "QIE">("QUSDC");
  const [amountText, setAmountText] = useState("0.10");
  const [summary, setSummary] = useState<Summary | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [giftAck, setGiftAck] = useState(false);

  const borrower = isAddress(borrowerText) ? (borrowerText as Address) : null;

  const refresh = useCallback(async () => {
    if (!borrower || !KIN_VAULT) return;
    setLoadError(null);
    try {
      const [debt, cap, pledge, record, preview] = await Promise.all([
        readDebt(borrower), readCap(borrower), readPledge(borrower), readRecord(borrower), readPreview(borrower).catch(() => null),
      ]);
      setSummary({ debt, cap, pledge, record, preview });
    } catch (err) {
      setLoadError(explainError(err).body);
    }
  }, [borrower]);

  useEffect(() => { void refresh(); }, [refresh]);

  if (!KIN_VAULT) return <Notice tone="warn" title="Not deployed yet">KinVault is not on mainnet yet, so there is nothing to pledge into. This page will work as soon as the address is set.</Notice>;

  const now = Math.floor(Date.now() / 1000);
  const pstate = summary ? pledgeState(summary.pledge, now) : "none";
  const isBorrower = Boolean(account && borrower && account.toLowerCase() === borrower.toLowerCase());
  const label = borrower ? teamLabel(borrower) : null;

  async function after(hash: unknown) { if (hash) await refresh(); }

  async function onPledge() {
    if (!borrower || !giftAck) return;
    reset();
    if (asset === "QIE") {
      const qie = parseUnitsSafe(amountText, 18);
      if (qie === null || qie === 0n) return;
      await after(await run({ to: requireVault(), data: encodeFunctionData({ abi: kinVaultAbi, functionName: "pledgeQIE", args: [borrower] }), value: qie }));
      return;
    }
    const raw = parseUnitsSafe(amountText, 6);
    if (raw === null || raw === 0n) return;
    const allowance = account ? await publicClient.readContract({ address: OFFICIAL.QUSDC, abi: erc20Abi, functionName: "allowance", args: [account, requireVault()] }) : 0n;
    if (allowance < raw) {
      const ok = await run({ to: OFFICIAL.QUSDC, data: encodeFunctionData({ abi: erc20Abi, functionName: "approve", args: [requireVault(), raw] }) });
      if (!ok) return;
    }
    await after(await run({ to: requireVault(), data: encodeFunctionData({ abi: kinVaultAbi, functionName: "pledgeQUSDC", args: [borrower, raw] }) }));
  }

  async function call(name: "activate" | "refund" | "release") {
    if (!borrower) return;
    reset();
    await after(await run({ to: requireVault(), data: encodeFunctionData({ abi: kinVaultAbi, functionName: name, args: [borrower] }) }));
  }

  async function onDecline() {
    reset();
    await after(await run({ to: requireVault(), data: encodeFunctionData({ abi: kinVaultAbi, functionName: "declinePending" }) }));
  }

  const qiePreview = asset === "QIE" && parseUnitsSafe(amountText, 18) !== null;

  return (
    <div className="space-y-6">
      <h1 className="font-serif text-3xl">Back one person's loan</h1>
      <Card>
        <Field label="Borrower's address" hint="from their share link">
          <input className={inputClass} value={borrowerText} onChange={(e) => setBorrowerText(e.target.value.trim())} />
        </Field>
        {borrowerText && !borrower ? <p className="mt-2 text-sm text-garnet">That is not a valid address.</p> : null}
        {borrower && !summary && !loadError ? <div className="mt-4"><Skeleton lines={3} /></div> : null}
        {loadError ? <div className="mt-4"><Notice tone="bad" title="Could not read this borrower">{loadError}</Notice></div> : null}
        {borrower && summary ? (
          <dl className="mt-4 grid grid-cols-2 gap-3 text-sm sm:grid-cols-4">
            <div><dt className="text-dim">Their loan</dt><dd>{formatUsdc(summary.debt)} QUSDC</dd></div>
            <div><dt className="text-dim">Health</dt><dd>{summary.preview ? formatHealth(summary.preview.hf) : "n/a"}</dd></div>
            <div><dt className="text-dim">Pledge limit</dt><dd>{formatUsdc(summary.cap)} QUSDC</dd></div>
            <div><dt className="text-dim">Track record</dt><dd>{summary.record.rescued} rescued, {summary.record.released} released</dd></div>
            <div className="col-span-2 sm:col-span-4">{label ? <Pill tone="warn">{label} (TEAM)</Pill> : <Pill>{shortAddress(borrower)}</Pill>}{" "}
              <Pill tone={pstate === "active" ? "good" : pstate === "pending" ? "info" : "neutral"}>pledge: {pstate}</Pill></div>
          </dl>
        ) : null}
      </Card>

      {borrower && summary && summary.pledge.amount === 0n ? (
        <Card>
          <div className="flex gap-2" role="group" aria-label="Pledge asset">
            {(["QUSDC", "QIE"] as const).map((a) => <Button key={a} variant={asset === a ? "primary" : "ghost"} onClick={() => setAsset(a)} aria-pressed={asset === a}>{a === "QUSDC" ? "Pledge dollars (QUSDC)" : "Pledge QIE"}</Button>)}
          </div>
          <div className="mt-4"><Field label={`Amount in ${asset}`} hint={asset === "QUSDC" ? "smallest 0.05" : "swapped to dollars behind a price floor"}>
            <input className={inputClass} inputMode="decimal" value={amountText} onChange={(e) => setAmountText(e.target.value)} />
          </Field></div>
          <Notice tone="warn" title="Read this first">If a rescue fires, your pledge is spent paying down their loan and does not come back. What is not spent returns to you after the loan is repaid or the pledge expires. It earns nothing.</Notice>
          <div className="mt-4">
            <label className="mb-3 flex items-start gap-2 text-sm">
              <input type="checkbox" className="mt-1 size-4 accent-amber" checked={giftAck} onChange={(e) => setGiftAck(e.target.checked)} />
              <span>I understand this is a gift, not a loan or a deposit. I have no claim on their collateral, and they may never repay.</span>
            </label>
            <Button disabled={!giftAck || (!qiePreview && asset === "QIE")} onClick={() => void onPledge()}>{account ? "Pledge" : "Connect wallet to pledge"}</Button>
          </div>
          {asset === "QIE" ? <Details summary="How the QIE swap is protected">The vault swaps your QIE to dollars on QIEDEX and refuses any price worse than the lower of the oracle feed and the pool, minus 2 percent. If the market moved, nothing is taken.</Details> : null}
        </Card>
      ) : null}

      {borrower && summary && summary.pledge.amount > 0n ? (
        <Card>
          <p className="text-sm text-dim">Pledge of {formatUsdc(summary.pledge.amount)} QUSDC by {shortAddress(summary.pledge.backer)}, {pstate === "expired" ? "expired" : `expires ${formatDate(summary.pledge.expiry)}`}.</p>
          <div className="mt-4 flex flex-wrap gap-3">
            {pstate === "pending" ? <Button onClick={() => void call("activate")}>Activate (needs a live loan)</Button> : null}
            {pstate === "active" && summary.debt === 0n ? <Button onClick={() => void call("release")}>Release (loan repaid, pledge goes home)</Button> : null}
            {pstate === "expired" ? <Button variant="ghost" onClick={() => void call("refund")}>Refund to the backer</Button> : null}
            {isBorrower && (pstate === "pending" || pstate === "active") ? <Button variant="ghost" onClick={() => void onDecline()}>Decline this pledge</Button> : null}
          </div>
          {pstate === "active" && summary.debt > 0n ? <p className="mt-2 text-xs text-dim">The pledge is active. It can be released once the loan is repaid in full, or refunded to the backer after it expires.</p> : null}
          {isBorrower && (pstate === "pending" || pstate === "active") ? <p className="mt-2 text-xs text-dim">Only the borrower can decline. Whatever has not been spent goes back to the backer. Anyone else pressing it gets "Nothing is waiting to be activated for this address."</p> : null}
        </Card>
      ) : null}
      <TxStatus state={state} />
    </div>
  );
}
