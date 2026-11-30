// File: web/components/RescueList.tsx
// /app/rescue: paste an address or pick from the borrowers that have a pledge (read from the census).
"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { isAddress, type Address } from "viem";
import { explorerTx } from "@/lib/chain";
import { healthFigure } from "@/lib/format";
import { RESCUE_TX } from "@/lib/proof";
import { healthReading, pledgeState, readPledge, readPreview } from "@/lib/vault";
import { Button, Card, Field, Notice, PageHead, SheetTitle, Skeleton, inputClass } from "./ui";
import { Who } from "./Who";

/** One row's live state, read from the vault (read-only): where the loan sits and whether a pledge is active. */
function RowState({ address }: { address: Address }) {
  const [state, setState] = useState<{ position: string; tone: string; pledge: string } | null>(null);
  useEffect(() => {
    let live = true;
    Promise.all([readPreview(address), readPledge(address)]).then(([preview, pledge]) => {
      if (!live) return;
      const reading = healthReading(preview.hf, preview.debt);
      const position = reading.kind === "no-loan" ? "No loan now" : reading.kind === "unreadable" ? "Health not shown" : `${healthFigure(reading.value)}, ${reading.kind === "above-line" ? "above the line" : "under the line"}`;
      const tone = reading.kind === "below-line" || reading.kind === "below-one" ? "text-garnet" : reading.kind === "above-line" ? "text-emerald" : "text-faint";
      const p = pledgeState(pledge, Math.floor(Date.now() / 1000));
      setState({ position, tone, pledge: p === "active" ? "Pledge active" : p === "pending" ? "Pledge waiting" : p === "expired" ? "Pledge expired" : "No pledge now" });
    }).catch(() => { if (live) setState({ position: "Could not read", tone: "text-faint", pledge: "" }); });
    return () => { live = false; };
  }, [address]);
  if (!state) return <span className="text-xs text-faint">reading</span>;
  return (
    <span className="flex flex-wrap justify-end gap-2">
      <span className={`stamp ${state.tone}`}>{state.position}</span>
      {state.pledge ? <span className={`stamp ${state.pledge === "Pledge active" ? "text-emerald" : "text-faint"}`}>{state.pledge}</span> : null}
    </span>
  );
}

interface CensusLists { kinline?: { pledgedBorrowers?: unknown }; market?: { liveBorrowers?: unknown } }

/** Pledged borrowers and the other live QIELend borrowers from a census body, or null when the body is not a census. */
export function censusLists(c: CensusLists | null | undefined): { pledged: string[]; market: string[] } | null {
  const pledged = c?.kinline?.pledgedBorrowers;
  if (!Array.isArray(pledged)) return null;
  const strings = (v: unknown): string[] => (Array.isArray(v) ? v.filter((x): x is string => typeof x === "string") : []);
  const seen = new Set(strings(pledged).map((a) => a.toLowerCase()));
  return { pledged: strings(pledged), market: strings(c?.market?.liveBorrowers).filter((a) => !seen.has(a.toLowerCase())) };
}

export function RescueList() {
  const [text, setText] = useState("");
  const [list, setList] = useState<string[] | null>(null);
  const [market, setMarket] = useState<string[] | null>(null);
  const [failed, setFailed] = useState(false);
  const router = useRouter();

  useEffect(() => {
    // A census 503 is "could not count", never "nobody here": only a 200 with a list fills the rows.
    fetch("/api/census.json").then((r) => { if (!r.ok) throw new Error(`census ${r.status}`); return r.json(); }).then((c: CensusLists) => {
      const lists = censusLists(c);
      if (!lists) throw new Error("census shape");
      setList(lists.pledged);
      setMarket(lists.market);
    }).catch(() => { setFailed(true); setList([]); setMarket([]); });
  }, []);

  return (
    <div className="mx-auto max-w-drive space-y-6">
      <PageHead title="Press Rescue on a loan near the line" lede="Open one loan to see how close it is to the rescue line. The Rescue button only works when the chain says it will." />
      <Card plane="plate">
        <SheetTitle>Loans that have had a pledge</SheetTitle>
        <p className="mb-2 text-sm text-dim">Unless a stamp below says otherwise, none of these is under the line right now. They are our own TEAM loans.</p>
        {list === null ? <Skeleton lines={2} /> : failed ? <Notice tone="warn">The list could not load. Paste an address below.</Notice> : list.length === 0 ? <p className="text-sm text-dim">No loan has had a pledge yet.</p> : (
          <ul className="divide-y divide-line">{list.map((a) => <li key={a}><Link href={`/rescue/${a}`} className="group flex min-h-14 flex-wrap items-center justify-between gap-3 py-2 no-underline"><span className="flex flex-col"><Who address={a} /><span className="text-sm text-faint transition-colors group-hover:text-amber">See this loan</span></span>{isAddress(a) ? <RowState address={a as Address} /> : null}</Link></li>)}</ul>
        )}
        <p className="mt-3 text-sm text-dim">These are our own TEAM loans, idle between demos unless a stamp says otherwise. {RESCUE_TX ? <>The last real rescue is <a href={explorerTx(RESCUE_TX)} target="_blank" rel="noreferrer" className="inline-flex min-h-11 items-center">on the explorer</a>. </> : null}Read live from the vault. A loan can be rescued only when it is under the line and its pledge is active; each page rehearses the press before the button lights.</p>
      </Card>
      {market && market.length > 0 ? (
        <Card>
          <SheetTitle aside={<>QIELend market, not Kinline users</>}>Other QIELend loans open right now</SheetTitle>
          <p className="mb-2 text-sm text-dim">Every address holding a QIELend dollar loan at the census block, read live from the vault&apos;s guarded health. None of them has a pledge, so none can be rescued yet: a backer would have to pledge for the loan first.</p>
          <ul className="divide-y divide-line">{market.map((a) => (
            <li key={a} className="py-2">
              <Link href={`/rescue/${a}`} className="group flex min-h-11 flex-wrap items-center justify-between gap-3 no-underline"><span className="flex flex-col"><Who address={a} /><span className="text-sm text-faint transition-colors group-hover:text-amber">See this loan</span></span>{isAddress(a) ? <RowState address={a as Address} /> : null}</Link>
              <Link href={`/app/pledge?borrower=${a}`} className="inline-flex min-h-11 items-center text-sm">Back this loan with a pledge</Link>
            </li>
          ))}</ul>
        </Card>
      ) : null}
      <Card>
        <Field label="Or paste any borrower address"><input className={inputClass} value={text} onChange={(e) => setText(e.target.value.trim())} /></Field>
        {text && !isAddress(text) ? <p className="mt-2 text-sm text-garnet" role="alert">That is not a wallet address. It should start with 0x and have 40 more letters and digits.</p> : null}
        <div className="mt-3"><Button variant="ghost" disabled={!isAddress(text)} onClick={() => router.push(`/rescue/${text}`)}>Open this loan</Button></div>
      </Card>
    </div>
  );
}
