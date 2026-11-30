// File: web/app/loan/[addr]/page.tsx
// /loan/[addr]: the product page. The live state and the press are client reads (components/loan/LoanPage); the Tape is a
// server read of the vault's event logs, streamed in under Suspense so it never holds up the press.
import { Suspense } from "react";
import { isAddress, type Address } from "viem";
import { LoanPage } from "@/components/loan/LoanPage";
import { LoanTape, LoanTapeLoading } from "@/components/loan/LoanTape";
import { Wrap } from "@/components/Shell";
import { LinkButton } from "@/components/ui";

export async function generateMetadata({ params }: { params: Promise<{ addr: string }> }) {
  const { addr } = await params;
  return { title: isAddress(addr) ? `Loan ${addr.slice(0, 6)}...${addr.slice(-4)} - Kinline` : "Not an address - Kinline" };
}

export default async function LoanRoute({ params }: { params: Promise<{ addr: string }> }) {
  const { addr } = await params;
  if (!isAddress(addr)) {
    return (
      <div className="ground-drive py-24">
        <Wrap>
          <h1 className="max-w-xl text-3xl text-text">That is not a valid address.</h1>
          <p className="mt-4 max-w-prose text-dim">A loan link ends in a 42-character address that starts with 0x. Ask the person who sent it to copy the link again, or find the loan in the list.</p>
          <div className="mt-8"><LinkButton href="/loans" size="lg">See the loans near the line</LinkButton></div>
        </Wrap>
      </div>
    );
  }
  return (
    <LoanPage borrower={addr as Address} tape={<Suspense fallback={<LoanTapeLoading />}><LoanTape borrower={addr} /></Suspense>} />
  );
}
