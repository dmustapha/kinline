// File: web/components/loan/tape.ts
// The loan's Tape from two real sources and nothing else:
// 1. KinVault's own event logs for this borrower (lib/loan-events.ts, read server-side): pledged, activated, rescued,
//    released, declined, refunded.
// 2. For our own TEAM loans only, the committed mainnet record (evidence/proof-txs.json): the QIELend borrow and repay
//    (not vault events) and the two refused presses (read-only calls), each marked `recorded`.
// No health history is drawn or invented: the chain does not keep one.
import { PROOF_CALLS, PROOF_TXS } from "@/lib/proof";
import { teamAddressFor } from "@/lib/team";
import type { TapeEntry } from "@/components/harbour";

const same = (a: string, b: string) => a.toLowerCase() === b.toLowerCase();

/** QIELend steps of our TEAM loans that are not vault events, by the committed proof label. */
const PROOF_STEPS: Record<string, { role: string; kind: TapeEntry["kind"]; line: string }> = {
  "seed-borrow": { role: "BORROWER-NEAR-LINE", kind: "borrowed", line: "Borrowed on QIELend" },
  "a-repay-full": { role: "BORROWER-NEAR-LINE", kind: "repaid", line: "Repaid in full on QIELend" },
  "b-borrow": { role: "BORROWER-LIVE", kind: "borrowed", line: "Borrowed on QIELend" },
  "b-repay-full": { role: "BORROWER-LIVE", kind: "repaid", line: "Repaid in full on QIELend" },
};

/** Recorded entries for one of our TEAM loans; empty for every other address. */
export function recordedEntries(borrower: string): TapeEntry[] {
  const out: TapeEntry[] = [];
  for (const row of PROOF_TXS) {
    const step = PROOF_STEPS[row.label];
    const owner = step ? teamAddressFor(step.role) : null;
    if (step && owner && same(owner, borrower) && row.block !== null) out.push({ block: row.block, kind: step.kind, lines: [step.line], tx: row.tx, recorded: true });
  }
  const near = teamAddressFor("BORROWER-NEAR-LINE");
  if (near && same(near, borrower)) {
    for (const call of PROOF_CALLS.filter((c) => c.label.startsWith("refusal") && c.block !== null)) {
      const cooldown = call.label === "refusal-cooldown";
      out.push({ block: call.block as number, kind: "refused", lines: ["Press refused", cooldown ? "too soon after the rescue" : "already healthy"], recorded: true, stamp: { text: cooldown ? "Cooldown" : "Healthy", tone: "garnet" } });
    }
  }
  return out;
}

/** Chain-log entries plus recorded ones, oldest first; a recorded entry never duplicates a logged transaction. */
export function mergeTape(fromLogs: TapeEntry[], borrower: string): TapeEntry[] {
  const seen = new Set(fromLogs.map((e) => e.tx?.toLowerCase()).filter(Boolean));
  const recorded = recordedEntries(borrower).filter((e) => !e.tx || !seen.has(e.tx.toLowerCase()));
  return [...fromLogs, ...recorded].sort((a, b) => a.block - b.block);
}
