// File: web/app/loan/[addr]/page.tsx
// Holding page for /loan/[addr] (owner W4: the loan page state machine, action plate, backer seat, tape).
import { RouteStub } from "@/components/RouteStub";

export default async function LoanPage({ params }: { params: Promise<{ addr: string }> }) {
  const { addr } = await params;
  const safe = /^0x[0-9a-fA-F]{40}$/.test(addr) ? addr : null;
  return (
    <RouteStub title="One loan"
      lede={safe ? `This loan's page is being rebuilt. Its health, its pledge and the Rescue press for ${safe.slice(0, 6)}...${safe.slice(-4)} are on the rescue page today.` : "That is not a QIE address. Paste the 0x address from the link you were sent."}
      links={safe ? [{ href: `/rescue/${safe}`, label: "Open this loan" }, { href: `/app/pledge?borrower=${safe}`, label: "Back this loan" }] : [{ href: "/loans", label: "See the loans near the line" }]} />
  );
}
