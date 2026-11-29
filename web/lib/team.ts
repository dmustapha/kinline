// File: web/lib/team.ts
// The disclosed TEAM wallet list. The file is committed; addresses are never hand-labelled elsewhere.
import teamFile from "../../team-wallets.json";
import type { TeamWallet } from "./census-core";
import { shortAddress } from "./format";

export const TEAM_WALLETS: TeamWallet[] = (teamFile as { wallets: TeamWallet[] }).wallets;

export function teamSet(): Set<string> {
  return new Set(TEAM_WALLETS.map((w) => w.address.toLowerCase()));
}

export function teamLabel(address: string): string | null {
  const hit = TEAM_WALLETS.find((w) => w.address.toLowerCase() === address.toLowerCase());
  return hit ? hit.label : null;
}

/** What a page prints for any address: the TEAM label when it is one of ours (INVARIANT 6), else the short address. */
export function labelFor(address: string): string {
  return teamLabel(address) ?? shortAddress(address);
}

/** The committed TEAM address for a role, e.g. "BORROWER-NEAR-LINE". */
export function teamAddressFor(role: string): string | null {
  return TEAM_WALLETS.find((w) => w.role === role)?.address ?? null;
}
