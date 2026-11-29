// File: web/lib/team.ts
// The disclosed TEAM wallet list. The file is committed; addresses are never hand-labelled elsewhere.
import teamFile from "../../team-wallets.json";
import type { TeamWallet } from "./census-core";

export const TEAM_WALLETS: TeamWallet[] = (teamFile as { wallets: TeamWallet[] }).wallets;

export function teamSet(): Set<string> {
  return new Set(TEAM_WALLETS.map((w) => w.address.toLowerCase()));
}

export function teamLabel(address: string): string | null {
  const hit = TEAM_WALLETS.find((w) => w.address.toLowerCase() === address.toLowerCase());
  return hit ? hit.label : null;
}
