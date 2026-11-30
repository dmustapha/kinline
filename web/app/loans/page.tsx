// File: web/app/loans/page.tsx
// Holding page for /loans (owner W5: the board and list of every open QIELend loan, under the line first).
import { RouteStub } from "@/components/RouteStub";

export default function LoansPage() {
  return (
    <RouteStub title="Loans near the line"
      lede="Every open QIELend loan at its real health, under the rescue line first. This page is being rebuilt; the same list is on the rescue page today."
      links={[{ href: "/app/rescue", label: "Open the rescue list" }, { href: "/app/pledge", label: "Back someone" }]} />
  );
}
