// File: web/lib/config.ts
// Public configuration. Only NEXT_PUBLIC_* values are readable in the browser; none of them is a secret.
// An unset vault address means "not deployed yet": every page then shows that state honestly instead of a number.
import { isAddress, type Address } from "viem";
import deployment from "../../deployments/mainnet.json";

function readAddress(raw: string | undefined): Address | null {
  return raw && isAddress(raw) ? (raw as Address) : null;
}

// The committed deployments/mainnet.json is the default, so a build with no env still shows the real contract. The env overrides it.
export const KIN_VAULT: Address | null = readAddress(process.env.NEXT_PUBLIC_KIN_VAULT_ADDRESS ?? deployment.kinVault);
export const ARMED_BORROWER: Address | null = readAddress(process.env.NEXT_PUBLIC_ARMED_BORROWER);
export const SPARE_BORROWER: Address | null = readAddress(process.env.NEXT_PUBLIC_SPARE_BORROWER);
export const DEPLOY_BLOCK: number = Number(process.env.NEXT_PUBLIC_DEPLOY_BLOCK ?? deployment.deployBlock) || 0;
export const DEPLOY_TX: string = process.env.NEXT_PUBLIC_DEPLOY_TX ?? deployment.deployTx;
export const RPC_URL: string = process.env.NEXT_PUBLIC_RPC_URL ?? "https://rpc5mainnet.qie.digital";
export const REPO_URL: string = process.env.NEXT_PUBLIC_REPO_URL ?? "";

/** The three real mainnet borrows that mined with receipt status 1 and QIELend Failure(3, 14, 4). Recompute: cast receipt <hash>. */
export const FAILED_BORROWS = [
  "0x732ed09973811f9bb0a0bb07dcb47f263f5f358443e2377192a049b1ad1e32ea",
  "0x3a26a6b5fe0d52d076a86b55bf432593f8262738417dabcfd90e0866844fec44",
  "0x584c59e95a2d053d5c58c71b26c24b1d142d6bf2171ddf57dafce5960c136ae7",
] as const;

/** Rescue band shown on gauges. The contract constants are the source of truth; these only draw the lines. */
export const TRIGGER_HF = 1.25;
export const TARGET_HF = 1.5;
