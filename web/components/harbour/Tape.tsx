// File: web/components/harbour/Tape.tsx
// The Tape (borrowed from Concept 2): every event for one loan, read from chain logs, printed on a perforated paper strip.
// Each entry carries its block (linked to the explorer) and, when there is one, its transaction. Recorded entries (copied
// from evidence/proof-txs.json, such as refusals that were calls and not transactions) say so. Empty state invites the
// first entry. Pure render of props; the reader lives with the caller.
import { explorerTx } from "@/lib/chain";
import type { TapeEntry, TapeKind, TapeProps } from "./types";

const STAMP = { sodium: "text-sodium border-sodium/60", emerald: "text-emerald border-emerald/60", garnet: "text-garnet border-garnet/60" } as const;
const EMPTY = "The first pledge will be written on this line, with its transaction.";

/** Plain word for each event kind, printed before the entry's own lines. */
export const TAPE_KIND_WORD: Record<TapeKind, string> = {
  borrowed: "Borrowed",
  pledged: "Pledged",
  activated: "Activated",
  rescued: "Rescued",
  refused: "Press refused",
  repaid: "Repaid",
  released: "Released",
  refunded: "Refunded",
};

const DOT: Record<TapeKind, string> = {
  borrowed: "bg-dim", pledged: "bg-sodium", activated: "bg-sodium", rescued: "bg-sodium",
  refused: "bg-garnet", repaid: "bg-emerald", released: "bg-emerald", refunded: "bg-emerald",
};

/** The explorer page of a block, built on the same explorer as explorerTx. */
export function explorerBlock(block: number): string {
  return explorerTx("0").replace(/\/tx\/0$/, `/block/${block}`);
}

const shortTx = (tx: string) => `${tx.slice(0, 6)}...${tx.slice(-4)}`;

function Entry({ e }: { e: TapeEntry }) {
  return (
    <li className={`relative border-t border-dashed border-text/20 py-3 ${e.highlight ? "-mx-5.5 border-l-3 border-l-sodium bg-sodium/10 pr-5.5 pl-5" : ""}`}>
      <span className="flex items-center gap-2 text-xs text-dim">
        <span aria-hidden="true" className={`size-1.5 shrink-0 rounded-full ${DOT[e.kind]}`} />
        <a href={explorerBlock(e.block)} target="_blank" rel="noreferrer" className="-my-3.5 inline-flex min-h-11 items-center text-dim underline decoration-text/20 underline-offset-3 hover:text-text">
          block {e.block.toLocaleString("en-US")}
        </a>
        {e.recorded ? <span className="text-faint">recorded</span> : null}
      </span>
      {e.lines.map((l, i) => <span key={`${i}-${l}`} className="block text-sm leading-snug">{l}</span>)}
      {e.stamp ? <span className={`mt-2 inline-block -rotate-3 rounded-sm border px-1.5 text-tag font-semibold ${STAMP[e.stamp.tone]}`}>{e.stamp.text}</span> : null}
      {e.tx ? (
        <a href={explorerTx(e.tx)} target="_blank" rel="noreferrer" className="-mb-2 flex min-h-11 items-center text-xs text-sodium underline decoration-sodium/30 underline-offset-3 hover:text-sodium-bright">
          {`tx ${shortTx(e.tx)}`}
        </a>
      ) : e.recorded ? <span className="mt-1 block text-xs text-faint">a call, not a transaction</span> : null}
    </li>
  );
}

export function Tape({ entries, closed = false, emptyText = EMPTY }: TapeProps) {
  if (entries.length === 0) {
    return (
      <div className="record-empty">
        <p className="text-base text-text">Nothing has happened to this loan through Kinline yet.</p>
        <p className="mt-4.5 flex min-h-12 items-end border-b border-dashed border-sodium/40 pb-2 text-sm text-faint">{emptyText}</p>
      </div>
    );
  }
  return (
    <aside className="tape" aria-label="Every event for this loan, read from chain logs">
      <h3 className="font-sans text-base font-semibold text-text">The tape</h3>
      <p className="mb-3 text-xs text-dim">every event for this loan, from chain logs</p>
      <ol>{entries.map((e) => <Entry key={`${e.block}-${e.kind}-${e.lines[0] ?? ""}`} e={e} />)}</ol>
      {closed ? <p className="mt-3.5 font-sans text-sm italic text-dim">File closed. A new loan opens a new page of tape.</p> : null}
    </aside>
  );
}
