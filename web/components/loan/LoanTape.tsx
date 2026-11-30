// File: web/components/loan/LoanTape.tsx
// Server component: reads this loan's vault events (lib/loan-events.ts) and prints the Tape. Streams in under Suspense so
// the loan's state and the press never wait on the explorer. A failed read says so; it is never shown as a quiet tape.
import { Tape } from "@/components/harbour";
import { loanEventsToTape, readLoanEvents, tapeClosed } from "@/lib/loan-events";
import { Notice, Skeleton } from "@/components/ui";
import { mergeTape } from "./tape";

export async function LoanTape({ borrower }: { borrower: string }) {
  try {
    const events = await readLoanEvents(borrower);
    const entries = mergeTape(loanEventsToTape(events), borrower);
    return <Tape entries={entries} closed={tapeClosed(events)} />;
  } catch {
    return <Notice tone="warn" title="Could not read this loan's record">The explorer did not answer, so the events for this address are not shown. This is not an empty record. Reload in a moment.</Notice>;
  }
}

export function LoanTapeLoading() {
  return <div className="record-empty"><Skeleton lines={4} /></div>;
}
