// File: web/app/loans/LoansBoard.tsx
// /loans: every open QIELend loan at its real height on one harbour, under the line first, then the same loans as rows
// with one plain sentence each, then a paste box for a backer who has an address but no link. Census list from
// /api/census.json (a census error is "could not count", never "no loans"); health and pledge read live per address.
"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useMemo, useState } from "react";
import { isAddress, type Address } from "viem";
import { Harbour, type LoanFloat } from "@/components/harbour";
import { censusLists } from "@/components/RescueList";
import { Wrap } from "@/components/Shell";
import { Button, Notice, Skeleton, TeamTag } from "@/components/ui";
import { Who } from "@/components/Who";
import { healthFigure } from "@/lib/format";
import { teamLabel } from "@/lib/team";
import { readParamsOnce, readPledge, readPreview } from "@/lib/vault";
import { Berth } from "./Berth";
import { FILTERS, boardSentence, filterFrom, filterRows, isBackable, isOpen, pasteProblem, ropeFromPledge, rowFrom, rowSentence, sortRows, type LoanFilter, type LoanRow } from "./loan-rows";

type Load = { phase: "loading" } | { phase: "failed" } | { phase: "ready"; block: number | null; rows: LoanRow[]; unread: string[] };

interface CensusBody { block?: unknown; kinline?: { pledgedBorrowers?: unknown }; market?: { liveBorrowers?: unknown } }

async function readRow(address: string, now: number, trigger?: bigint): Promise<LoanRow> {
  const a = address as Address;
  const [preview, pledge] = await Promise.all([readPreview(a), readPledge(a)]);
  return rowFrom(address, preview, pledge, now, trigger);
}

async function loadBoard(): Promise<Load> {
  const r = await fetch("/api/census.json");
  if (!r.ok) throw new Error(`census ${r.status}`); // a 503 is "could not count", never "nobody here"
  const body = (await r.json()) as CensusBody;
  const lists = censusLists(body);
  if (!lists) throw new Error("census shape");
  const addresses = [...lists.market, ...lists.pledged].filter((a) => isAddress(a));
  const params = await readParamsOnce().catch(() => null);
  const now = Math.floor(Date.now() / 1000);
  const settled = await Promise.allSettled(addresses.map((a) => readRow(a, now, params?.triggerHf)));
  const rows = settled.flatMap((s) => (s.status === "fulfilled" ? [s.value] : []));
  const unread = addresses.filter((_, i) => settled[i]?.status === "rejected");
  return { phase: "ready", block: typeof body.block === "number" ? body.block : null, rows: sortRows(rows), unread };
}

export function LoansBoard() {
  const params = useSearchParams();
  const router = useRouter();
  const filter = filterFrom(params?.get("filter"));
  const [load, setLoad] = useState<Load>({ phase: "loading" });

  const refresh = useCallback(() => {
    setLoad({ phase: "loading" });
    loadBoard().then(setLoad).catch(() => setLoad({ phase: "failed" }));
  }, []);
  useEffect(refresh, [refresh]);

  const setFilter = (f: LoanFilter) => router.replace(f === "all" ? "/loans" : `/loans?filter=${f}`, { scroll: false });
  const backing = filter === "backable";

  return (
    <>
      <StageBand load={load} onRetry={refresh} />
      {backing ? <PasteBand backing /> : null}
      <ListBand load={load} filter={filter} onFilter={setFilter} onRetry={refresh} />
      {backing ? null : <PasteBand backing={false} />}
    </>
  );
}

/* ---------- Band 1: the harbour board ---------- */

function StageBand({ load, onRetry }: { load: Load; onRetry: () => void }) {
  const open = load.phase === "ready" ? load.rows.filter(isOpen) : [];
  const floats: LoanFloat[] = open.map((r) => ({ address: r.address, hf: r.hf, debt: r.debt ?? undefined, rope: ropeFromPledge(r.pledge), team: teamLabel(r.address) }));
  const sentence = load.phase === "ready" ? boardSentence(load.rows, load.block) : null;
  return (
    <section className="ground-drive pb-20 pt-12 lg:pt-16" aria-labelledby="loans-h1">
      <Wrap className="grid items-start gap-12 lg:grid-cols-12 lg:gap-16">
        <div className="lg:col-span-4 lg:pt-6">
          <p className="text-sm text-faint">Open loans on QIELend, QIE mainnet</p>
          <h1 id="loans-h1" className="mt-3 text-display font-semibold tracking-tight text-text">Loans near the line</h1>
          <p className="mt-6 text-lg text-text" aria-live="polite">{sentence ?? (load.phase === "failed" ? "We could not count the loans just now." : "Reading every open loan from the chain.")}</p>
          <p className="mt-4 text-base text-dim">Each float sits at its real health. Higher means further from the water. Under the red line, a backer&apos;s pledge can be spent to lift it back to 1.5; below the water, QIELend lets anyone liquidate it.</p>
          <p className="mt-4 text-sm text-faint">These are QIELend&apos;s own borrowers, not Kinline users. Where an address is ours, it says TEAM.</p>
        </div>
        <div className="lg:col-span-8">
          <div className="ground-harbour px-4 pb-6 pt-8 sm:px-8">
            {load.phase === "ready" && floats.length > 0 ? (
              <Harbour mode="board" loans={floats} hrefFor={(a) => `/loan/${a}`} label={`${sentence ?? ""} Each loan is drawn as a float at its health; select one to open it.`} />
            ) : load.phase === "failed" ? (
              <div className="flex min-h-96 flex-col items-start justify-center gap-4 px-4">
                <Notice tone="warn" title="The loan count could not load">That does not mean there are no loans. The census read failed, so nothing is drawn rather than an empty harbour. Try again, or paste an address below.</Notice>
                <Button variant="ghost" onClick={onRetry}>Read the loans again</Button>
              </div>
            ) : load.phase === "ready" ? (
              <p className="flex min-h-96 items-center px-4 text-lg text-dim">No open QIELend loan was found at this block. The harbour is empty, and the board will fill as soon as someone borrows.</p>
            ) : (
              <div className="min-h-96 px-4 py-10"><Skeleton lines={5} /></div>
            )}
          </div>
          {load.phase === "ready" && floats.length > 0 ? (
            <p className="mt-4 text-sm text-dim">Read live from the vault&apos;s guarded health{load.block ? <> after the census at block <span className="font-mono text-text">{load.block.toLocaleString("en-US")}</span></> : null}. Select a float to open that loan.</p>
          ) : null}
        </div>
      </Wrap>
    </section>
  );
}

/* ---------- Band 2: the list ---------- */

function ListBand({ load, filter, onFilter, onRetry }: { load: Load; filter: LoanFilter; onFilter: (f: LoanFilter) => void; onRetry: () => void }) {
  const rows = useMemo(() => (load.phase === "ready" ? filterRows(load.rows, filter) : []), [load, filter]);
  const counts = useMemo(() => {
    const all = load.phase === "ready" ? load.rows : [];
    return { all: all.length, under: filterRows(all, "under").length, backable: filterRows(all, "backable").length } as Record<LoanFilter, number>;
  }, [load]);
  return (
    <section className="pb-24 pt-20" aria-labelledby="list-h2">
      <Wrap>
        <div className="flex flex-wrap items-end justify-between gap-6">
          <div className="max-w-xl">
            <h2 id="list-h2" className="text-3xl font-semibold text-text">{filter === "backable" ? "Loans with no backer yet" : "Every loan, one line each"}</h2>
            <p className="mt-3 text-base text-dim">{filter === "backable" ? "Any of these can take a pledge today. A pledge is a gift that can only repay that one loan; what is not spent comes back." : "Same order as the board: the ones closest to the water first."}</p>
          </div>
          <div className="seg-track" role="group" aria-label="Show">
            {FILTERS.map((f) => (
              <button key={f.id} type="button" className="seg min-h-11 whitespace-nowrap px-3 text-sm sm:px-4" aria-pressed={filter === f.id} onClick={() => onFilter(f.id)}>
                {f.label}{load.phase === "ready" ? <span className="ml-2 font-mono text-xs text-faint">{counts[f.id]}</span> : null}
              </button>
            ))}
          </div>
        </div>
        <div className="mt-10">
          {load.phase === "loading" ? <div className="sheet p-8"><Skeleton lines={4} /></div> : null}
          {load.phase === "failed" ? (
            <div className="space-y-4">
              <Notice tone="warn" title="The list could not load">We could not read the census, so we cannot say which loans are open. This is not an empty list. Paste an address below to open one loan directly.</Notice>
              <Button variant="ghost" onClick={onRetry}>Read the loans again</Button>
            </div>
          ) : null}
          {load.phase === "ready" ? <Rows rows={rows} filter={filter} unread={load.unread} /> : null}
        </div>
      </Wrap>
    </section>
  );
}

function Rows({ rows, filter, unread }: { rows: LoanRow[]; filter: LoanFilter; unread: string[] }) {
  return (
    <>
      {rows.length === 0 ? (
        <p className="record-empty text-lg text-dim">{filter === "under" ? "No loan is under the line right now. Switch to all open loans to see the nearest one." : filter === "backable" ? "Every open loan already has a backer. Paste an address below if you were sent one." : "No loan to show."}</p>
      ) : (
        <ol className="sheet divide-y divide-line overflow-hidden">
          {rows.map((r) => <RowItem key={r.address} row={r} backing={filter === "backable"} />)}
        </ol>
      )}
      {unread.length > 0 ? <p className="mt-4 text-sm text-faint">{unread.length} {unread.length === 1 ? "address" : "addresses"} from the census could not be read from the vault just now and {unread.length === 1 ? "is" : "are"} not shown.</p> : null}
    </>
  );
}

const TONE: Record<LoanRow["kind"], string> = { underwater: "text-garnet", under: "text-garnet", near: "text-sodium", safe: "text-emerald", far: "text-emerald", unread: "text-faint", "no-loan": "text-faint" };

function RowItem({ row, backing }: { row: LoanRow; backing: boolean }) {
  const team = teamLabel(row.address);
  const under = row.kind === "under" || row.kind === "underwater";
  return (
    <li className={`relative flex flex-col gap-x-8 gap-y-3 px-5 py-4 sm:flex-row sm:items-center sm:px-7 ${under ? "bg-garnet/5" : ""}`}>
      {under ? <span aria-hidden="true" className="absolute inset-y-0 left-0 w-0.5 bg-garnet-rule" /> : null}
      <div className="hidden sm:block"><Berth hf={row.kind === "no-loan" ? undefined : row.hf} tied={row.pledge === "active" || row.pledge === "pending"} /></div>
      <div className="min-w-0 flex-1">
        <p className={`text-xl font-semibold ${under ? "text-garnet" : row.kind === "no-loan" || row.kind === "unread" ? "text-dim" : "text-text"}`}>
          {row.hf !== null ? <span className={`font-mono ${TONE[row.kind]}`}>{healthFigure(row.hf)}</span> : null}{row.hf !== null ? rowSentence(row).slice(healthFigure(row.hf).length) : rowSentence(row)}
        </p>
        <p className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-dim">
          {team ? <TeamTag /> : null}
          <Who address={row.address} />
          {team ? <span className="font-mono text-xs text-faint">{`${row.address.slice(0, 6)}...${row.address.slice(-4)}`}</span> : null}
          {row.debt ? <span>owes <span className="font-mono text-text">{row.debt}</span> dollars</span> : null}
          {!team ? <span className="text-faint">QIELend market, not a Kinline user</span> : null}
        </p>
      </div>
      <div className="flex shrink-0 flex-wrap gap-3 sm:justify-end">
        {backing && isBackable(row) ? <Link href={`/loan/${row.address}#back`} className="btn btn-ghost">Back this loan</Link> : null}
        <Link href={`/loan/${row.address}`} className="btn btn-ghost" aria-label={`See this loan, ${rowSentence(row)}`}>See this loan</Link>
      </div>
    </li>
  );
}

/* ---------- Band 3: paste an address ---------- */

function PasteBand({ backing }: { backing: boolean }) {
  const [text, setText] = useState("");
  const router = useRouter();
  const problem = pasteProblem(text);
  const ok = text.trim() !== "" && problem === null;
  const go = () => { if (ok) router.push(`/loan/${text.trim()}${backing ? "#back" : ""}`); };
  return (
    <section className={`ground-deck ${backing ? "py-20" : "py-24"}`} aria-labelledby="paste-h2">
      <Wrap className="relative grid gap-10 lg:grid-cols-12 lg:gap-16">
        <div className="lg:col-span-5">
          <h2 id="paste-h2" className="text-3xl font-semibold text-text">{backing ? "Back one person's loan" : "Have a borrower's link?"}</h2>
          <p className="mt-4 text-base text-dim">{backing ? "Paste the address from their link, or pick a loan with no backer from the list. You will see where their loan sits before you are asked for anything." : "Paste the address from it to open that loan. It works for any QIELend borrower, listed here or not."}</p>
          <p className="mt-4 text-base text-text">A pledge is a gift that can only repay that one loan. What is not spent comes back.</p>
        </div>
        <form className="plate p-6 sm:p-9 lg:col-span-7" onSubmit={(e) => { e.preventDefault(); go(); }}>
          <label htmlFor="paste-address" className="text-sm text-faint">Paste the address from their link</label>
          <input id="paste-address" className="field field-lg mt-2" placeholder="0x..." spellCheck={false} autoComplete="off" value={text}
            onChange={(e) => setText(e.target.value.trim())} aria-invalid={problem !== null} aria-describedby="paste-msg" />
          <p id="paste-msg" className={`mt-3 min-h-6 text-sm ${problem ? "text-garnet" : "text-faint"}`} role={problem ? "alert" : undefined}>
            {problem ?? "A wallet address starts with 0x and has 40 more letters and digits."}
          </p>
          <div className="mt-4"><Button type="submit" size="lg" variant={backing ? "primary" : "ghost"} disabled={!ok}>{backing ? "Open their loan" : "Open this loan"}</Button></div>
        </form>
      </Wrap>
    </section>
  );
}
