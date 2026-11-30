// File: web/components/harbour/Tape.tsx
// The Tape (borrowed from Concept 2): every event for one loan, read from chain logs, as a perforated paper strip.
// Empty state invites the first entry. Recorded entries (from evidence/proof-txs.json) say so.
import { explorerTx } from "@/lib/chain";
import type { TapeProps } from "./types";

const STAMP = { sodium: "text-sodium", emerald: "text-emerald", garnet: "text-garnet" } as const;
const EMPTY = "The first pledge will be written on this line, with its transaction.";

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
      <p className="mb-2 text-xs text-dim">every event for this loan, from chain logs</p>
      <ol>
        {entries.map((e) => (
          <li key={`${e.block}-${e.kind}-${e.lines[0] ?? ""}`} className={`border-t border-dashed border-text/20 py-2.75 ${e.highlight ? "-mx-5.5 border-l-3 border-l-sodium bg-sodium/10 px-5.5" : ""}`}>
            <span className="block text-xs text-dim">block {e.block.toLocaleString("en-US")}{e.recorded ? " (recorded)" : ""}</span>
            {e.lines.map((l) => <span key={l} className="block text-sm">{l}</span>)}
            {e.stamp ? <span className={`stamp mt-1.5 -rotate-3 ${STAMP[e.stamp.tone]}`}>{e.stamp.text}</span> : null}
            {e.tx ? <a href={explorerTx(e.tx)} target="_blank" rel="noreferrer" className="flex min-h-11 items-center text-xs">{`${e.tx.slice(0, 6)}...${e.tx.slice(-4)}`}</a> : null}
          </li>
        ))}
      </ol>
      {closed ? <p className="mt-3.5 font-sans text-sm italic text-dim">File closed. A new loan opens a new page of tape.</p> : null}
    </aside>
  );
}
