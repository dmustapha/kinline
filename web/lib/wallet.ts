// File: web/lib/wallet.ts
// Browser wallet layer: EIP-6963 discovery (QIE Wallet, MetaMask and any other announced provider), connect,
// and add or switch to chain 1990. [UNVERIFIED end to end on a real QIE Wallet: risk U2, tested with MetaMask-class providers only in spec].
import { createWalletClient, custom, isAddress, type Address, type AddEthereumChainParameter, type EIP1193Provider } from "viem";
import { qieMainnet } from "@adapters/qie/chain";
import { QIE_EXPLORER_URL, QIE_RPC_URL } from "@adapters/qie/chain";

export interface DiscoveredWallet {
  id: string;
  name: string;
  provider: EIP1193Provider;
}

const CHAIN_HEX = "0x7c6";

interface Announce {
  detail: { info: { uuid: string; name: string; rdns: string }; provider: EIP1193Provider };
}

export function discoverWallets(onFound: (w: DiscoveredWallet) => void): () => void {
  const seen = new Set<string>();
  const handler = (event: Event) => {
    const { info, provider } = (event as unknown as Announce).detail;
    if (seen.has(info.uuid)) return;
    seen.add(info.uuid);
    onFound({ id: info.uuid, name: info.name, provider });
  };
  window.addEventListener("eip6963:announceProvider", handler);
  window.dispatchEvent(new Event("eip6963:requestProvider"));
  const legacy = (window as unknown as { ethereum?: EIP1193Provider }).ethereum;
  const timer = window.setTimeout(() => {
    if (seen.size === 0 && legacy) onFound({ id: "injected", name: "Browser wallet", provider: legacy });
  }, 400);
  return () => {
    window.removeEventListener("eip6963:announceProvider", handler);
    window.clearTimeout(timer);
  };
}

export async function requestAccount(provider: EIP1193Provider): Promise<Address> {
  const first = accountFromEvent(await provider.request({ method: "eth_requestAccounts" }));
  if (!first) throw new Error("The wallet returned no account.");
  return first;
}

/** The exact add-chain payload, also printed as the manual card (components/AddChainCard.tsx). */
export const ADD_CHAIN_PARAMS: AddEthereumChainParameter = {
  chainId: CHAIN_HEX,
  chainName: "QIE Mainnet",
  nativeCurrency: { name: "QIE", symbol: "QIE", decimals: 18 },
  rpcUrls: [QIE_RPC_URL],
  blockExplorerUrls: [QIE_EXPLORER_URL],
};

/** Raised when the wallet accepted the prompts but still reports another chain. Mapped to plain copy in lib/errors.ts. */
export class WrongChainError extends Error {
  readonly code = "WRONG_CHAIN";
  constructor(readonly reported: string) {
    super(`The wallet reports chain ${reported}, not ${CHAIN_HEX}.`);
  }
}

async function reportedChain(provider: EIP1193Provider): Promise<string> {
  return ((await provider.request({ method: "eth_chainId" })) as string).toLowerCase();
}

/**
 * Switch to chain 1990, adding it first when the wallet does not know it (EIP-3326 then EIP-3085).
 * A user rejection (4001) is never retried. After the prompts the chain id is read back, because some wallets
 * (and the QIE Wallet is UNVERIFIED, risk U2) resolve the add call without switching.
 */
export async function ensureChain1990(provider: EIP1193Provider): Promise<void> {
  if ((await reportedChain(provider)) === CHAIN_HEX) return;
  try {
    await provider.request({ method: "wallet_switchEthereumChain", params: [{ chainId: CHAIN_HEX }] });
  } catch (err) {
    if ((err as { code?: number }).code === 4001) throw err;
    await provider.request({ method: "wallet_addEthereumChain", params: [ADD_CHAIN_PARAMS] });
    if ((await reportedChain(provider)) !== CHAIN_HEX) {
      await provider.request({ method: "wallet_switchEthereumChain", params: [{ chainId: CHAIN_HEX }] });
    }
  }
  const final = await reportedChain(provider);
  if (final !== CHAIN_HEX) throw new WrongChainError(final);
}

export function walletClientFor(provider: EIP1193Provider, account: Address) {
  return createWalletClient({ account, chain: qieMainnet, transport: custom(provider) });
}

export function isQieChain(chainId: unknown): boolean {
  return typeof chainId === "string" && chainId.toLowerCase() === CHAIN_HEX;
}

/**
 * Silent restore on page load (F-16, F-17): eth_accounts never opens a prompt; it lists accounts only for a site the
 * person already connected. Returns null when there is none or the wallet does not answer.
 */
export async function restoreAccount(provider: EIP1193Provider): Promise<{ account: Address; onQie: boolean } | null> {
  try {
    const first = accountFromEvent(await provider.request({ method: "eth_accounts" }));
    if (!first) return null;
    return { account: first, onQie: isQieChain(await provider.request({ method: "eth_chainId" })) };
  } catch {
    return null;
  }
}

/** The account an accountsChanged event names, or null when the payload is not a list whose first entry is an address (stress ST-FE-2). */
export function accountFromEvent(accs: unknown): Address | null {
  const first: unknown = Array.isArray(accs) ? accs[0] : undefined;
  return typeof first === "string" && isAddress(first, { strict: false }) ? (first as Address) : null;
}
