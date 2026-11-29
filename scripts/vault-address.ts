// File: scripts/vault-address.ts
// Which KinVault a read-only script should check: an explicit env value wins, otherwise the committed deployment file.
// Why: verify-claims used to skip its two vault checks whenever KIN_VAULT_ADDRESS was unset, so a plain `pnpm verify-claims`
// silently dropped the on-chain vault evidence from evidence/claims.json.
import { readFileSync } from "node:fs";
import { isAddress, type Address } from "viem";

export function resolveVaultAddress(envValue: string | undefined, deploymentFile: string): Address | null {
  if (envValue && isAddress(envValue)) return envValue;
  try {
    const parsed = JSON.parse(readFileSync(deploymentFile, "utf8")) as { kinVault?: string };
    return parsed.kinVault && isAddress(parsed.kinVault) ? parsed.kinVault : null;
  } catch {
    return null;
  }
}
