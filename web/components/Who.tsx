// File: web/components/Who.tsx
// The one way a page names an address it did not type in (F-6, INVARIANT 6): a TEAM wallet always carries its TEAM
// label; anything else shows the short address. With `link`, it opens on the explorer.
import { labelFor, teamLabel } from "@/lib/team";
import { AddressLink } from "./ui";

export function Who({ address, link = false }: { address: string; link?: boolean }) {
  const team = teamLabel(address);
  const text = labelFor(address);
  if (link) return <AddressLink address={address} label={text} />;
  return team ? <span className="inline-block font-semibold text-amber" title={address}>{team}</span> : <span className="font-mono" title={address}>{text}</span>;
}
