// File: web/lib/claims.ts
// The committed claims snapshot (evidence/claims.json, written by scripts/verify-claims.ts). Every figure shown in the app
// that is not read live comes from here, with its recompute command. Never from the PRD text.
import claimsFile from "../../evidence/claims.json";

export interface Claim {
  id: string;
  label: string;
  value: string;
  unit: string;
  source: string;
  recompute: string;
}

export interface ClaimsSnapshot {
  schema: string;
  chainId: number;
  block: string;
  blockTimestamp: string;
  claims: Claim[];
  skipped: string[];
}

export const CLAIMS = claimsFile as unknown as ClaimsSnapshot;

export function claim(id: string): Claim {
  const hit = CLAIMS.claims.find((c) => c.id === id);
  if (!hit) throw new Error(`claim ${id} is missing from evidence/claims.json: run pnpm verify-claims`);
  return hit;
}

export function claimValue(id: string): string {
  return claim(id).value;
}
