// File: web/app/evidence/page.tsx
// Holding page for /evidence (owner W6: census, the one real rescue, recompute commands, status-truth, limits).
import { RouteStub } from "@/components/RouteStub";

export default function EvidencePage() {
  return (
    <RouteStub title="The evidence room"
      lede="Every number Kinline shows, with the command that re-derives it from the chain. This room is being joined into one page; its parts are open today."
      links={[{ href: "/census", label: "The count" }, { href: "/proof", label: "Check it yourself" }, { href: "/status-truth", label: "What disagrees" }]} />
  );
}
