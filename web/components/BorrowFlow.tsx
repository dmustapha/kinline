// File: web/components/BorrowFlow.tsx
// Guided borrow (C4): type the QIE, read one sentence, tap Borrow, approve each step. Every step is verified on chain.
"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { formatUnits } from "viem";
import { fetchQuote, type Quote } from "@adapters/qie/qielend-api";
import { adviseCap } from "@/lib/engine/cap";
import { planBorrowSteps, repayMaxSteps, stepTookEffect, type Step, type StepPlan } from "@/lib/engine/steps";
import { codeSentence, dryRunStep, readMarket, readPosition, type MarketState } from "@/lib/market";
import { readPrices, type PriceSnapshot } from "@/lib/prices";
import { formatAge, formatUsdc, validateAmount } from "@/lib/format";
import { explainError } from "@/lib/errors";
import { publicClient } from "@/lib/chain";
import { walletClientFor } from "@/lib/wallet";
import { Button, Card, Details, Field, Notice, PageHead, SheetTitle, Skeleton, TxLink, inputClass } from "./ui";
import { ShareCard } from "./ShareCard";
import { useWallet } from "./WalletProvider";
import { guarded } from "./async-guards";

type ChipState = "waiting" | "active" | "done" | "rejected" | "refused" | "cancelled" | "failed";

/** Thrown when the dry run says QIELend would answer the step with a failure code; nothing has been signed. */
class StepRefused extends Error {}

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
  const flight = useRef(false); // a double tap never starts a second sequence (F-4)

  useEffect(() => {
    Promise.all([readPrices(), readMarket()]).then(([p, m]) => { setPrices(p); setMarket(m); }).catch((e) => setLoadError(explainError(e).body));
  }, []);

  useEffect(() => {
    if (!account) return;
    readPosition(account).then((p) => setDebt(p.debt)).catch(() => setDebt(null));
  }, [account, message]);

  // One parser for the typed amount (F-15): "1e3", " 2 " with junk, or "0x10" are not amounts.
  const qieCheck = validateAmount(qieText, 18);
  const qieNormalized = qieCheck.ok ? formatUnits(qieCheck.raw, 18) : null;
  const qieAmount = qieNormalized ? Number(qieNormalized) : Number.NaN;
  const advice = useMemo(() => {
    if (!prices || !market || !Number.isFinite(qieAmount) || qieAmount <= 0) return null;
    const existingDebtUsd = debt ? Number(formatUnits(debt, 6)) : 0;
    return adviseCap({ qieIn: qieAmount, collateralFactor: market.collateralFactor, priceUsd: prices.worseUsd, existingDebtUsd, poolCashUsd: market.cashUsd });
  }, [prices, market, qieAmount, debt]);

  // Debounced, and a reply for an earlier amount never lands after a newer one (F-15).
  useEffect(() => {
    setQuote(null);
    if (!advice || advice.safeBorrowUsd <= 0 || !qieNormalized) return;
    let stale = false;
    const timer = setTimeout(() => {
      fetchQuote(qieNormalized, (Math.floor(advice.safeBorrowUsd * 1e6) / 1e6).toString()).then((q) => { if (!stale) setQuote(q); }).catch(() => { if (!stale) setQuote(null); });
    }, 400);
    return () => { stale = true; clearTimeout(timer); };
  }, [advice, qieNormalized]);

  const borrowText = advice ? (Math.floor(advice.safeBorrowUsd * 1e6) / 1e6).toFixed(6) : "0";

  async function sendStep(step: Step, from: `0x${string}`): Promise<`0x${string}`> {
    if (!provider) throw new Error("wallet missing");
    const hash = await walletClientFor(provider, from).sendTransaction({ to: step.to, data: step.data, value: step.value });
    const receipt = await publicClient.waitForTransactionReceipt({ hash, timeout: 90_000 });
    if (receipt.status !== "success") throw new Error("The transaction was mined but did not go through.");
    return hash;
  }

  /** Dry run first (F-14): a nonzero QIELend code stops the flow before the wallet opens. */
  async function checkStep(step: Step, from: `0x${string}`) {
    const code = await dryRunStep(step, from);
    if (code === null) return;
    setChips((c) => ({ ...c, [step.id]: "refused" }));
    throw new StepRefused(codeSentence(step.label, code));
  }

  async function oneStep(step: Step, from: `0x${string}`): Promise<`0x${string}`> {
    setChips((c) => ({ ...c, [step.id]: "active" }));
    try {
      await checkStep(step, from);
      return await sendStep(step, from);
    } catch (err) {
      // A cancelled or failed step never stays "active".
      if (!(err instanceof StepRefused)) setChips((c) => ({ ...c, [step.id]: explainError(err).name === "UserRejected" ? "cancelled" : "failed" }));
      throw err;
    }
  }

  async function runSteps(steps: Step[]): Promise<boolean> {
    if (!account) return false;
    for (const step of steps) {
      const before = await readPosition(account);
      const hash = await oneStep(step, account);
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

  function onBorrow() {
    if (!account) return connect();
    return guarded(flight, borrowSequence);
  }

  async function borrowSequence() {
    if (!account) return;
    setBusy(true); setMessage(null); setChips({}); setHashes({});
    try {
      if (!qieNormalized) return;
      const built = await planBorrowSteps(account, qieNormalized, borrowText);
      setPlan(built);
      if (!built.ready) { setMessage({ tone: "bad", text: built.blockers.join(" ") || "QIELend says this cannot be built right now." }); return; }
      const ok = await runSteps(built.steps);
      if (ok) setMessage({ tone: "good", text: "Your loan is live. Invite someone to back it with the link below." });
    } catch (err) {
      setMessage({ tone: "bad", text: err instanceof StepRefused ? err.message : explainError(err).body });
    } finally { setBusy(false); }
  }

  function onRepayAll() {
    return guarded(flight, repaySequence);
  }

  async function repaySequence() {
    if (!account || debt === null || debt === 0n) return;
    setBusy(true); setMessage(null);
    try {
      const ok = await runSteps(repayMaxSteps(debt));
      if (ok) setMessage({ tone: "good", text: "Loan repaid in full. If someone pledged, they can now release their pledge." });
    } catch (err) {
      setMessage({ tone: "bad", text: err instanceof StepRefused ? err.message : explainError(err).body });
    } finally { setBusy(false); }
  }

  const origin = typeof window !== "undefined" ? window.location.origin : "";

  return (
    <div className="mx-auto max-w-drive space-y-6">
      <PageHead title="Borrow dollars without selling your QIE" lede="Type how much QIE you will put in. The page tells you how many QUSDC (QIE's dollar coin) you can borrow with room to spare, and the price where the loan would turn dangerous." />
      {loadError ? <Notice tone="bad" title="Could not read the market">{loadError}</Notice> : null}
      <Card plane="plate">
        <Field label="How much QIE will you put in?" hint="QIE">
          <input className={inputClass} inputMode="decimal" value={qieText} onChange={(e) => setQieText(e.target.value)} aria-describedby="advice" aria-invalid={!qieCheck.ok} />
        </Field>
        <div id="advice" className="well mt-5 min-h-16 border-l-2 border-l-amber px-4 py-4" aria-live="polite">
          {!prices || !market ? <Skeleton lines={2} /> : advice && advice.safeBorrowUsd > 0 ? (
            <p className="text-xl leading-snug">
              You can safely borrow up to <span className="figure text-amber-bright">{advice.safeBorrowUsd.toFixed(4)}</span> <span className="text-amber-bright">QUSDC</span>. Your loan is in danger if QIE falls below <span className="figure text-garnet">${advice.dangerPriceUsd.toFixed(4)}</span>.
            </p>
          ) : <p className="text-dim">Type an amount of QIE above zero.{!qieCheck.ok && qieText.trim() !== "" ? ` ${qieCheck.message}` : ""}</p>}
          {advice && advice.safeBorrowUsd > 0 ? <p className="mt-2 text-sm text-dim">This is advice, not a promise. QIELend decides the real limit, and every step is checked against what QIELend actually did.</p> : null}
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
      {!plan ? (
        <Card>
          <SheetTitle>What happens when you press Borrow</SheetTitle>
          <ol className="space-y-2 text-sm text-dim">
            <li><span className="mr-2 font-mono text-xs text-amber">1</span>Your QIE is wrapped so QIELend can hold it.</li>
            <li><span className="mr-2 font-mono text-xs text-amber">2</span>You approve QIELend to take it, then supply it.</li>
            <li><span className="mr-2 font-mono text-xs text-amber">3</span>It is turned on as collateral, then the dollars are borrowed.</li>
          </ol>
          <p className="mt-3 text-sm text-dim">Each step waits for the chain and checks that QIELend really did it before the next one starts. Nothing here can move your QIE anywhere else.</p>
        </Card>
      ) : null}
      {plan ? (
        <Card>
          <SheetTitle>Your steps</SheetTitle>
          <p className="text-sm text-dim">Steps ({plan.source === "qielend-api" ? "built by QIELend" : "built locally from the contract calls"}). Approve each one in your wallet.</p>
          <ol className="mt-3 space-y-2">
            {plan.steps.map((s, i) => (
              <li key={s.id} className={`well flex min-h-12 items-center justify-between gap-3 border-l-2 px-4 py-2 text-sm ${chips[s.id] === "done" ? "border-l-emerald" : chips[s.id] === "active" ? "border-l-amber" : chips[s.id] === "rejected" || chips[s.id] === "refused" || chips[s.id] === "failed" ? "border-l-garnet" : "border-l-line-strong"}`}>
                <span><span className="mr-2 font-mono text-xs text-faint">{i + 1}</span>{s.label}</span>
                <span className={chips[s.id] === "done" ? "text-emerald" : chips[s.id] === "rejected" || chips[s.id] === "refused" || chips[s.id] === "failed" ? "text-garnet" : "text-dim"}>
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
      {account && debt && debt > 0n ? <ShareCard borrower={account} origin={origin} /> : null}
    </div>
  );
}
