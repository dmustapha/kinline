// File: web/components/BorrowFlow.tsx
// Guided borrow (C4): type the QIE, read one sentence, tap Borrow, approve each step. Every step is verified on chain.
"use client";

import { useEffect, useMemo, useState } from "react";
import { formatUnits } from "viem";
import { fetchQuote, type Quote } from "@adapters/qie/qielend-api";
import { adviseCap } from "@/lib/engine/cap";
import { planBorrowSteps, repayMaxSteps, stepTookEffect, type Step, type StepPlan } from "@/lib/engine/steps";
import { readMarket, readPosition, type MarketState } from "@/lib/market";
import { readPrices, type PriceSnapshot } from "@/lib/prices";
import { formatAge, formatUsdc } from "@/lib/format";
import { explainError } from "@/lib/errors";
import { publicClient } from "@/lib/chain";
import { walletClientFor } from "@/lib/wallet";
import { Button, Card, Details, Field, Notice, Skeleton, TxLink, inputClass } from "./ui";
import { useWallet } from "./WalletProvider";

type ChipState = "waiting" | "active" | "done" | "rejected";

export function BorrowFlow() {
  const { account, provider, connect } = useWallet();
  const [qieText, setQieText] = useState("2");
  const [prices, setPrices] = useState<PriceSnapshot | null>(null);
  const [market, setMarket] = useState<MarketState | null>(null);
  const [quote, setQuote] = useState<Quote | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [plan, setPlan] = useState<StepPlan | null>(null);
  const [chips, setChips] = useState<Record<string, ChipState>>({});
  const [hashes, setHashes] = useState<Record<string, string>>({});
  const [message, setMessage] = useState<{ tone: "good" | "bad" | "info"; text: string; tx?: string } | null>(null);
  const [debt, setDebt] = useState<bigint | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    Promise.all([readPrices(), readMarket()]).then(([p, m]) => { setPrices(p); setMarket(m); }).catch((e) => setLoadError(explainError(e).body));
  }, []);

  useEffect(() => {
    if (!account) return;
    readPosition(account).then((p) => setDebt(p.debt)).catch(() => setDebt(null));
  }, [account, message]);

  const qieAmount = Number(qieText);
  const advice = useMemo(() => {
    if (!prices || !market || !Number.isFinite(qieAmount) || qieAmount <= 0) return null;
    const existingDebtUsd = debt ? Number(formatUnits(debt, 6)) : 0;
    return adviseCap({ qieIn: qieAmount, collateralFactor: market.collateralFactor, priceUsd: prices.worseUsd, existingDebtUsd, poolCashUsd: market.cashUsd });
  }, [prices, market, qieAmount, debt]);

  useEffect(() => {
    if (!advice || advice.safeBorrowUsd <= 0) { setQuote(null); return; }
    fetchQuote(qieText, (Math.floor(advice.safeBorrowUsd * 1e6) / 1e6).toString()).then(setQuote).catch(() => setQuote(null));
  }, [advice, qieText]);

  const borrowText = advice ? (Math.floor(advice.safeBorrowUsd * 1e6) / 1e6).toFixed(6) : "0";

  async function sendStep(step: Step, from: `0x${string}`): Promise<`0x${string}`> {
    if (!provider) throw new Error("wallet missing");
    const hash = await walletClientFor(provider, from).sendTransaction({ to: step.to, data: step.data, value: step.value });
    const receipt = await publicClient.waitForTransactionReceipt({ hash, timeout: 90_000 });
    if (receipt.status !== "success") throw new Error("The transaction was mined but did not go through.");
    return hash;
  }

  async function runSteps(steps: Step[]): Promise<boolean> {
    if (!account) return false;
    for (const step of steps) {
      setChips((c) => ({ ...c, [step.id]: "active" }));
      const before = await readPosition(account);
      const hash = await sendStep(step, account);
      setHashes((h) => ({ ...h, [step.id]: hash }));
      const after = await readPosition(account);
      if (!stepTookEffect(step.id, before, after)) {
        setChips((c) => ({ ...c, [step.id]: "rejected" }));
        setMessage({ tone: "bad", text: `REJECTED: the step "${step.label}" mined, but QIELend did not apply it. Nothing was lent. Open the transaction in status-truth to see QIELend's own reason.`, tx: hash });
        return false;
      }
      setChips((c) => ({ ...c, [step.id]: "done" }));
    }
    return true;
  }

  async function onBorrow() {
    if (!account) { await connect(); return; }
    setBusy(true); setMessage(null); setChips({}); setHashes({});
    try {
      const built = await planBorrowSteps(account, qieText, borrowText);
      setPlan(built);
      if (!built.ready) { setMessage({ tone: "bad", text: built.blockers.join(" ") || "QIELend says this cannot be built right now." }); return; }
      const ok = await runSteps(built.steps);
      if (ok) setMessage({ tone: "good", text: "Your loan is live. Send the link below to a relative so they can back it." });
    } catch (err) {
      setMessage({ tone: "bad", text: explainError(err).body });
    } finally { setBusy(false); }
  }

  async function onRepayAll() {
    if (!account || debt === null || debt === 0n) return;
    setBusy(true); setMessage(null);
    try {
      const ok = await runSteps(repayMaxSteps(debt));
      if (ok) setMessage({ tone: "good", text: "Loan repaid in full. If a relative pledged, they can now release their pledge." });
    } catch (err) {
      setMessage({ tone: "bad", text: explainError(err).body });
    } finally { setBusy(false); }
  }

  const shareLink = account && typeof window !== "undefined" ? `${window.location.origin}/app/pledge?borrower=${account}` : null;

  return (
    <div className="space-y-6">
      <h1 className="font-serif text-3xl">Borrow dollars without selling your QIE</h1>
      {loadError ? <Notice tone="bad" title="Could not read the market">{loadError}</Notice> : null}
      <Card>
        <Field label="How much QIE will you put in?" hint="QIE">
          <input className={inputClass} inputMode="decimal" value={qieText} onChange={(e) => setQieText(e.target.value)} aria-describedby="advice" />
        </Field>
        <div id="advice" className="mt-4 min-h-16">
          {!prices || !market ? <Skeleton lines={2} /> : advice && advice.safeBorrowUsd > 0 ? (
            <p className="font-serif text-xl leading-snug">
              You can safely borrow up to <span className="text-amber">{advice.safeBorrowUsd.toFixed(4)} QUSDC</span>. Your loan is in danger if QIE falls below <span className="text-amber">${advice.dangerPriceUsd.toFixed(4)}</span>.
            </p>
          ) : <p className="text-dim">Type an amount of QIE above zero.</p>}
          {advice && advice.safeBorrowUsd > 0 ? <p className="mt-2 text-xs text-dim">This is advice, not a promise. QIELend decides the real limit, and every step below is checked against what QIELend actually did.</p> : null}
        </div>
        {prices ? (
          <Details summary="How this was worked out">
            <p>QIE price used: the lower of the oracle feed (${prices.feedUsd.toFixed(4)}) and the QIEDEX pool (${prices.poolUsd.toFixed(4)}), which is ${prices.worseUsd.toFixed(4)}. The feed is {formatAge(prices.feedAgeSeconds)} old. Collateral factor {market?.collateralFactor ?? "n/a"}. The safe amount is 60 percent of the maximum.</p>
            {quote ? <p className="mt-2">QIELend's own calculator allows up to {quote.maxBorrowableQUSDC} QUSDC for this amount (health at that maximum is {quote.scenarios.at(-1)?.healthFactor ?? "n/a"}). This page is advice only; QIELend enforces the real limit.</p> : null}
          </Details>
        ) : null}
        <div className="mt-5 flex flex-wrap gap-3">
          <Button onClick={() => void onBorrow()} disabled={busy || !advice || advice.safeBorrowUsd <= 0}>{account ? (busy ? "Working" : "Borrow") : "Connect wallet to borrow"}</Button>
          {debt && debt > 0n ? <Button variant="ghost" disabled={busy} onClick={() => void onRepayAll()}>Repay all ({formatUsdc(debt)} QUSDC)</Button> : null}
        </div>
      </Card>
      {plan ? (
        <Card>
          <p className="text-sm text-dim">Steps ({plan.source === "qielend-api" ? "built by QIELend" : "built locally from the contract calls"}). Approve each one in your wallet.</p>
          <ol className="mt-3 space-y-2">
            {plan.steps.map((s, i) => (
              <li key={s.id} className="flex items-center justify-between gap-3 rounded-lg border border-line px-3 py-2 text-sm">
                <span>{i + 1}. {s.label}</span>
                <span className={chips[s.id] === "done" ? "text-emerald" : chips[s.id] === "rejected" ? "text-garnet" : "text-dim"}>
                  {chips[s.id] ?? "waiting"} {hashes[s.id] ? <TxLink hash={hashes[s.id] ?? ""} /> : null}
                </span>
              </li>
            ))}
          </ol>
        </Card>
      ) : null}
      {message ? (
        <Notice tone={message.tone}>
          {message.text} {message.tx ? <a href={`/status-truth?tx=${message.tx}`}>See what QIELend said</a> : null}
        </Notice>
      ) : null}
      {shareLink && debt && debt > 0n ? (
        <Card>
          <p className="font-serif text-lg">Share with a relative</p>
          <p className="mt-1 text-sm text-dim">They open this link, choose how much to pledge, and your loan has cover. Your QIE stays in your own QIELend position; Kinline never holds it.</p>
          <input readOnly className={`${inputClass} mt-3`} value={shareLink} onFocus={(e) => e.currentTarget.select()} aria-label="Share link" />
        </Card>
      ) : null}
    </div>
  );
}
