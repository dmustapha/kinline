// File: web/components/BorrowFlow.tsx
// Guided borrow (C4): type the QIE, read one sentence, tap Borrow, approve each step. Every step is verified on chain.
// Waterline layout (v2): the amount and the advice sentence beside a preview of where the new loan would float, the five
// checked steps as one path, then the invite. Logic (amounts, dry runs, step checks, builder) is unchanged from v1.
"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { formatUnits } from "viem";
import { fetchQuote, type Quote } from "@adapters/qie/qielend-api";
import { adviseCap } from "@/lib/engine/cap";
import { planBorrowSteps, repayMaxSteps, stepTookEffect, type Step, type StepPlan } from "@/lib/engine/steps";
import { codeSentence, dryRunStep, readMarket, readPosition, type MarketState } from "@/lib/market";
import { readPrices, type PriceSnapshot } from "@/lib/prices";
import { formatAge, formatUsdc, healthFigure, validateAmount } from "@/lib/format";
import { explainError } from "@/lib/errors";
import { publicClient } from "@/lib/chain";
import { walletClientFor } from "@/lib/wallet";
import { Harbour } from "./harbour";
import { Wrap } from "./Shell";
import { Button, Details, Field, Notice, Skeleton, TxLink, inputLargeClass } from "./ui";
import { BackerLink, ShareCard } from "./ShareCard";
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
  const live = advice && advice.safeBorrowUsd > 0 ? advice : null;
  const borrowLabel = live ? `Borrow ${(Math.floor(Number(borrowText) * 1e4) / 1e4).toFixed(4)} dollars` : "Borrow";
  const steps = plan ? plan.steps.map((s) => ({ id: s.id, label: s.label, note: null as string | null })) : PLAIN_STEPS;

  return (
    <div className="space-y-0">
      {/* Band 1: the amount, the one sentence, and where the loan would float. */}
      <section className="bleed-x ground-drive -mt-10 pb-20 pt-12 sm:-mt-14 lg:pt-16" aria-labelledby="borrow-h1">
        <Wrap className="grid items-start gap-12 lg:grid-cols-12 lg:gap-16">
          <div className="lg:col-span-6">
            <p className="text-sm text-faint">Borrow on QIELend, QIE mainnet</p>
            <h1 id="borrow-h1" className="mt-3 text-display font-semibold tracking-tight text-text">Borrow dollars without selling your QIE</h1>
            <p className="mt-5 max-w-prose text-base text-dim">Type how much QIE you will put in. The page tells you how many QUSDC (QIE&apos;s dollar coin) you can borrow with room to spare, and the price where the loan would turn dangerous.</p>
            {loadError ? <div className="mt-6"><Notice tone="bad" title="Could not read the market">{loadError}</Notice></div> : null}
            <div className="plate mt-8 p-6 sm:p-8">
              <Field label="How much QIE will you put in?" hint="QIE">
                <input className={inputLargeClass} inputMode="decimal" value={qieText} onChange={(e) => setQieText(e.target.value)} aria-describedby="advice" aria-invalid={!qieCheck.ok} />
              </Field>
              <div id="advice" className="mt-6 min-h-16" aria-live="polite">
                {!prices || !market ? <Skeleton lines={2} /> : live ? (
                  <p className="text-2xl font-semibold leading-snug text-text">
                    You can safely borrow up to <span className="figure text-sodium-bright">{live.safeBorrowUsd.toFixed(4)}</span> <span className="text-sodium-bright">QUSDC</span>. Your loan is in danger if QIE falls below <span className="figure text-garnet">${live.dangerPriceUsd.toFixed(4)}</span>.
                  </p>
                ) : <p className="text-lg text-dim">Type an amount of QIE above zero.{!qieCheck.ok && qieText.trim() !== "" ? ` ${qieCheck.message}` : ""}</p>}
                {live ? <p className="mt-3 text-sm text-dim">This is advice, not a promise. QIELend decides the real limit, and every step is checked against what QIELend actually did.</p> : null}
              </div>
              <div className="mt-7 flex flex-wrap items-center gap-3">
                <Button size="lg" onClick={() => void onBorrow()} disabled={busy || !advice || advice.safeBorrowUsd <= 0}>{account ? (busy ? "Working" : borrowLabel) : "Connect wallet to borrow"}</Button>
                {debt && debt > 0n ? <Button variant="ghost" disabled={busy} onClick={() => void onRepayAll()}>Repay all ({formatUsdc(debt)} QUSDC)</Button> : null}
              </div>
              <div className="mt-6 border-t border-dashed border-line-strong pt-5 text-sm text-dim">
                <p><span className="font-semibold text-text">Why this number.</span> We take the lower of two QIE prices, work out the most QUSDC QIELend would lend against your QIE, and suggest 60 percent of it. That way the loan starts well above the 1.25 rescue line, with room for the price to move.</p>
                {prices ? (
                  <Details summary="How this was worked out">
                    <p>QIE price used: the lower of the oracle feed (${prices.feedUsd.toFixed(4)}) and the QIEDEX pool (${prices.poolUsd.toFixed(4)}), which is ${prices.worseUsd.toFixed(4)}. The feed is {formatAge(prices.feedAgeSeconds)} old. Collateral factor {market?.collateralFactor ?? "n/a"}. The safe amount is 60 percent of the maximum.</p>
                    {quote ? <p className="mt-2">QIELend&apos;s own calculator allows up to {quote.maxBorrowableQUSDC} QUSDC for this amount (health at that maximum is {quote.scenarios.at(-1)?.healthFactor ?? "n/a"}). This page is advice only; QIELend enforces the real limit.</p> : null}
                  </Details>
                ) : null}
              </div>
            </div>
          </div>
          <PreviewFloat advice={live} />
        </Wrap>
      </section>

      {/* Band 2: the five checked steps, as one guided path. */}
      <section className="bleed-x ground-ledger py-20" aria-labelledby="steps-h2">
        <Wrap>
          <div className="grid gap-6 lg:grid-cols-12 lg:gap-16">
            <div className="lg:col-span-5">
              <h2 id="steps-h2" className="text-3xl font-semibold text-text">{plan ? "Your steps" : "What happens when you press Borrow"}</h2>
              <p className="mt-3 text-base text-dim">
                {plan ? <>Steps ({plan.source === "qielend-api" ? "built by QIELend" : "built locally from the contract calls"}). Approve each one in your wallet.</> : "Five steps, each one signed by you."}
              </p>
            </div>
            <p className="text-base text-dim lg:col-span-7 lg:pt-2">Each step waits for the chain and checks that QIELend really did it before the next one starts. Nothing here can move your QIE anywhere else.</p>
          </div>
          <div className="relative mt-12">
            <span aria-hidden="true" className="absolute bottom-6 left-5 top-6 w-0.5 bg-rope/50 lg:bottom-auto lg:left-6 lg:right-6 lg:top-5 lg:h-0.5 lg:w-auto" />
            <ol className="relative grid gap-6 lg:grid-flow-col lg:auto-cols-fr">
              {steps.map((s, i) => <StepKnot key={s.id} n={i + 1} label={s.label} note={s.note} state={plan ? chips[s.id] ?? "waiting" : null} hash={hashes[s.id]} />)}
            </ol>
          </div>
          {message ? (
            <div className="mt-10">
              <Notice tone={message.tone}>
                {message.text} {message.tx ? <a href={`/evidence?tx=${message.tx}#status-truth`}>See what QIELend said</a> : null}
              </Notice>
            </div>
          ) : null}
        </Wrap>
      </section>

      {/* Band 3: the hand-off. Once a loan is live, the invite; before that, what the invite will be. */}
      <section className="bleed-x ground-deck py-20" aria-label="Invite a backer">
        <Wrap className="relative">
          {account && debt && debt > 0n ? <ShareCard borrower={account} origin={origin} /> : <InviteAhead />}
        </Wrap>
      </section>
    </div>
  );
}

/** The five steps in plain verbs, shown before QIELend builds the real plan. */
const PLAIN_STEPS = [
  { id: "wrap", label: "Wrap", note: "Your QIE is wrapped so QIELend can hold it." },
  { id: "approve", label: "Approve", note: "You let QIELend take the wrapped QIE." },
  { id: "supply", label: "Supply", note: "QIELend receives it as your deposit." },
  { id: "turn-on", label: "Turn on", note: "It is switched on as collateral." },
  { id: "borrow", label: "Borrow", note: "The dollars arrive in your wallet." },
];

const KNOT: Record<ChipState, string> = {
  waiting: "border-line-strong text-faint bg-well",
  active: "border-sodium text-sodium bg-plate",
  done: "border-emerald text-emerald bg-plate",
  rejected: "border-garnet text-garnet bg-plate",
  refused: "border-garnet text-garnet bg-plate",
  cancelled: "border-line-strong text-dim bg-plate",
  failed: "border-garnet text-garnet bg-plate",
};

function StepKnot({ n, label, note, state, hash }: { n: number; label: string; note: string | null; state: ChipState | null; hash?: string }) {
  const s = state ?? "waiting";
  const bad = s === "rejected" || s === "refused" || s === "failed";
  return (
    <li className="relative flex gap-4 lg:flex-col lg:gap-3">
      <span aria-hidden="true" className={`relative z-1 inline-flex size-11 shrink-0 items-center justify-center rounded-full border-2 font-mono text-sm ${KNOT[s]}`}>{s === "done" ? "ok" : n}</span>
      <div className="min-w-0 pt-2 lg:pt-0">
        <p className="text-lg font-semibold text-text"><span className="sr-only">Step {n}: </span>{label}</p>
        {note ? <p className="mt-1 text-sm text-dim">{note}</p> : null}
        {state ? (
          <p className={`mt-1 text-sm ${s === "done" ? "text-emerald" : bad ? "text-garnet" : s === "active" ? "text-sodium" : "text-dim"}`}>
            {s === "done" ? "checked on chain" : s} {hash ? <TxLink hash={hash} /> : null}
          </p>
        ) : null}
      </div>
    </li>
  );
}

/** Where the new loan would float at the safe amount: the loan drawing, no rope yet, with the two prices beside it. */
function PreviewFloat({ advice }: { advice: { healthAtSafe: number; dangerPriceUsd: number; rescuePriceUsd: number } | null }) {
  const hf = advice && Number.isFinite(advice.healthAtSafe) ? Number(healthFigure(advice.healthAtSafe)) : null;
  const label = hf === null ? "Where a new loan would float, once an amount is typed." : `Preview: at the safe amount the new loan would start at health ${healthFigure(hf)}, above the 1.25 rescue line, with no backer tied on yet.`;
  return (
    <div className="lg:col-span-6 lg:pt-10">
      <div className="ground-harbour px-3 pb-4 pt-6 sm:px-6">
        <p className="relative z-1 px-2 text-sm text-dim">Preview, not a loan yet: where this loan would float</p>
        <Harbour mode="loan" loans={[{ address: "preview", hf, rope: "none" }]} label={label} />
      </div>
      <dl className="well mt-5 grid divide-y divide-line sm:grid-cols-3 sm:divide-x sm:divide-y-0">
        <div className="px-5 py-4"><dt className="text-xs text-faint">It would start at health</dt><dd className="mt-1 font-mono text-lg text-text">{hf === null ? "n/a" : healthFigure(hf)}</dd></div>
        <div className="px-5 py-4"><dt className="text-xs text-faint">Reaches the 1.25 line if QIE falls to</dt><dd className="mt-1 font-mono text-lg text-sodium">{advice ? `$${advice.rescuePriceUsd.toFixed(4)}` : "n/a"}</dd></div>
        <div className="px-5 py-4"><dt className="text-xs text-faint">In danger if QIE falls below</dt><dd className="mt-1 font-mono text-lg text-garnet">{advice ? `$${advice.dangerPriceUsd.toFixed(4)}` : "n/a"}</dd></div>
      </dl>
      <p className="mt-3 text-sm text-faint">Worked out from today&apos;s lower QIE price. Health moves with the price; this is where it would start, not a promise of where it stays.</p>
    </div>
  );
}

/** Before a loan exists: the invite the borrower will send, so the end of the path is visible from the start. */
function InviteAhead() {
  return (
    <div className="grid items-center gap-10 lg:grid-cols-12 lg:gap-16">
      <div className="lg:col-span-5">
        <h2 className="text-3xl font-semibold text-text">Then, invite one person to back it</h2>
        <p className="mt-4 text-base text-dim">When your loan is live, this space becomes your invite: a link, a WhatsApp button and a QR code. The person you send it to can tie a pledge to your loan, and only to your loan.</p>
      </div>
      <div className="lg:col-span-7"><BackerLink muted /></div>
    </div>
  );
}
