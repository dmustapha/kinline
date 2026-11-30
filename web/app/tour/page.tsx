// File: web/app/tour/page.tsx
// Holding page for /tour (owner W6: the numbered two-minute tour; presenter READY / NOT READY unchanged in logic).
import { RouteStub } from "@/components/RouteStub";

export default function TourPage() {
  return (
    <RouteStub title="Two minutes, five checks"
      lede="Nothing needs a wallet. The tour is being rebuilt; the same five steps run on the demo page today."
      links={[{ href: "/demo", label: "Start the tour" }]} />
  );
}
