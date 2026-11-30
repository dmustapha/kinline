// File: web/components/loan/BackSeatForm.tsx
// The backer's form inside the BackSeat (#back), moved here from the old /app/pledge page with its logic intact:
// Dollars or plain QIE, the amount, the gift weight (the visitor's own input against this borrower's limit), the PD-8 gift
// sentence with its checkbox gating the button, and the vault's own rules checked BEFORE the wallet opens (F-10).
// The approve and the pledge share one in-flight slot, so a double tap cannot pledge twice (F-4).
"use client";

import { useEffect, useState } from "react";
import { encodeFunctionData, type Address } from "viem";
import { kinVaultAbi } from "@shared/kinvault-abi";
import { OFFICIAL, publicClient } from "@/lib/chain";
import { MIN_PLEDGE_QUSDC } from "@/lib/config";
import { erc20Abi } from "@/lib/abis";
import { formatUsdc, validateAmount } from "@/lib/format";
import { precheckPledge, requireVault, type PledgeView } from "@/lib/vault";
import { Details, Notice, Skeleton } from "@/components/ui";
import { TxStatus } from "@/components/TxStatus";
import { useTx, type RunOne } from "@/components/useTx";

/** The exact PD-8 acknowledgement. Pinned: test/loan-page.test.ts and the honesty-string test. */
export const GIFT_SENTENCE = "I understand this is a gift, not a loan or a deposit. I have no claim on their collateral, and they may never repay.";

/** Approve (only if needed) then pledge, inside one in-flight slot. */
async function approveThenPledge(one: RunOne, account: Address | null, borrower: Address, raw: bigint) {
  const allowance = account ? await publicClient.readContract({ address: OFFICIAL.QUSDC, abi: erc20Abi, functionName: "allowance", args: [account, requireVault()] }) : 0n;
  if (allowance < raw && !(await one({ to: OFFICIAL.QUSDC, data: encodeFunctionData({ abi: erc20Abi, functionName: "approve", args: [requireVault(), raw] }) }))) return null;
  return one({ to: requireVault(), data: encodeFunctionData({ abi: kinVaultAbi, functionName: "pledgeQUSDC", args: [borrower, raw] }) });
}

/** The tag the backer is about to hang, filled to the amount typed against the pledge limit. The visitor's own input. */
function GiftWeight({ fill }: { fill: number }) {
  const level = Math.min(1, Math.max(0.04, fill));
  const h = Math.round(68 * level);
  return (
    <svg aria-hidden="true" viewBox="0 0 82 104" className="h-26 w-auto shrink-0">
      <circle cx="41" cy="10" r="7" fill="none" className="stroke-sodium" strokeWidth="2" />
      <path d="M41 17v14" className="stroke-rope" strokeWidth="4" />
      <rect x="21" y="31" width="40" height="68" rx="8" className="fill-sodium stroke-sodium" fillOpacity=".08" strokeWidth="1.5" />
      <rect x="21.75" y={99 - h} width="38.5" height={h - 0.75} rx={h > 60 ? 7 : 0} className="fill-sodium" opacity=".85" />
      <text x="41" y="62" textAnchor="middle" className="hb-label fill-dim" fontSize="11">{Math.round(Math.min(1, fill) * 100)}%</text>
    </svg>
  );
}

function AssetSwitch({ asset, onPick }: { asset: "QUSDC" | "QIE"; onPick: (a: "QUSDC" | "QIE") => void }) {
  return (
    <div className="seg-track" role="group" aria-label="Pledge in">
      {(["QUSDC", "QIE"] as const).map((a) => (
        <button type="button" key={a} className="btn seg min-h-11 px-5 text-sm" onClick={() => onPick(a)} aria-pressed={asset === a}>{a === "QUSDC" ? "Dollars" : "Plain QIE"}</button>
      ))}
    </div>
  );
}

export interface BackSeatFormProps {
  borrower: Address;
  pledge: PledgeView;
  cap: bigint | null;
  minPledge: bigint | null;
  onConfirmed: (block: bigint | null) => void;
}

export function BackSeatForm({ borrower, pledge, cap, minPledge, onConfirmed }: BackSeatFormProps) {
  const { state, run, runExclusive, busy, account, lastBlock } = useTx();
  const [asset, setAsset] = useState<"QUSDC" | "QIE">("QUSDC");
  const [amountText, setAmountText] = useState("0.10");
  const [giftAck, setGiftAck] = useState(false);
  const [refusal, setRefusal] = useState<{ title: string; body: string } | null>(null);

  // A new borrower or asset starts clean: no carried-over gift acknowledgement (F-12).
  useEffect(() => { setGiftAck(false); setRefusal(null); }, [borrower, asset]);

  if (cap === null) return <div className="reserve-page mt-4"><Skeleton lines={4} /></div>;
  const amount = validateAmount(amountText, asset === "QIE" ? 18 : 6);
  const minText = minPledge != null ? formatUsdc(minPledge) : MIN_PLEDGE_QUSDC;
  const fill = asset === "QUSDC" && amount.ok && cap > 0n ? Number(amount.raw) / Number(cap) : 0;
  const belowMin = asset === "QUSDC" && amount.ok && minPledge != null && amount.raw < minPledge;

  async function onPledge() {
    if (!giftAck || !amount.ok) return;
    setRefusal(null);
    let hash: unknown;
    if (asset === "QIE") {
      hash = await run({ to: requireVault(), data: encodeFunctionData({ abi: kinVaultAbi, functionName: "pledgeQIE", args: [borrower] }), value: amount.raw });
    } else {
      const refused = precheckPledge({ cap: cap ?? 0n, minPledge: minPledge ?? 0n, pledge }, amount.raw, account);
      if (refused) { setRefusal(refused); return; }
      const raw = amount.raw;
      hash = await runExclusive((one) => approveThenPledge(one, account, borrower, raw));
    }
    if (hash) onConfirmed(lastBlock());
  }

  const unit = asset === "QUSDC" ? "dollars" : "QIE";
  return (
    <div>
      <AssetSwitch asset={asset} onPick={setAsset} />
      <label className="mt-7 block">
        <span className="text-sm text-faint">{asset === "QUSDC" ? "Amount in dollars (QUSDC)" : "Amount in QIE"}</span>
        <div className="mt-2 flex items-center gap-5">
          <div className="relative flex-1">
            <input className="field field-lg w-full pr-40 font-mono" inputMode="decimal" value={amountText} aria-invalid={!amount.ok} aria-describedby="amount-msg"
              onChange={(e) => { setAmountText(e.target.value); setRefusal(null); }} />
            <span className="pointer-events-none absolute right-5 top-1/2 -translate-y-1/2 text-xs text-faint">{asset === "QUSDC" ? `the smallest is ${minText}` : "swapped behind a price floor"}</span>
          </div>
          {asset === "QUSDC" ? <GiftWeight fill={fill} /> : null}
        </div>
      </label>
      <p id="amount-msg" className="mt-3 min-h-6 text-sm text-dim" aria-live="polite">
        {!amount.ok ? <span className="text-garnet">{amount.message}</span> : asset === "QUSDC" ? (
          <>Your gift fills <span className="text-text">{Math.round(Math.min(1, fill) * 100)} percent</span> of this borrower&apos;s pledge limit of <span className="font-mono text-text">{formatUsdc(cap)}</span> dollars.{fill > 1 ? " That is over the limit; the vault would refuse it." : ""}{belowMin ? ` That is below the smallest pledge of ${minText} QUSDC; the vault would refuse it.` : ""}</>
        ) : "The vault swaps your QIE to dollars on QIEDEX and refuses any price worse than its floor."}
      </p>
      <p className="mt-5 text-sm text-dim">If a rescue fires, the part it spends pays down their loan and does not come back. What is not spent returns to you after the loan is repaid or the pledge expires. It earns nothing.</p>
      <label className="gift-frame mt-5 cursor-pointer items-start text-text">
        <input type="checkbox" className="mt-1 size-5 shrink-0 accent-sodium" checked={giftAck} onChange={(e) => setGiftAck(e.target.checked)} />
        <span>{GIFT_SENTENCE}</span>
      </label>
      <div className="mt-6 flex flex-wrap items-center gap-4">
        <button type="button" className={`btn btn-lg ${giftAck && amount.ok ? "btn-primary" : "btn-off"}`} disabled={!giftAck || !amount.ok || busy} onClick={() => void onPledge()}>
          {account ? `Pledge ${amount.ok ? amountText.trim() : ""} ${unit}`.replace(/\s+/g, " ") : "Connect wallet to pledge"}
        </button>
      </div>
      <p className="mt-4 text-sm text-faint">{giftAck ? "" : "The button wakes up once you tick the box. "}We check the vault&apos;s own limits before your wallet opens. Nothing is sent if they refuse.</p>
      {refusal ? <div className="mt-4"><Notice tone="bad" title={refusal.title}>{refusal.body} Nothing was sent; your wallet was not opened.</Notice></div> : null}
      {asset === "QIE" ? <Details summary="How the QIE swap is protected">The vault swaps your QIE to dollars on QIEDEX and refuses any price worse than the lower of the oracle feed and the pool, minus 2 percent. If the market moved, nothing is taken.</Details> : null}
      <div className="mt-4"><TxStatus state={state} /></div>
    </div>
  );
}
