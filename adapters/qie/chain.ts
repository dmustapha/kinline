// File: adapters/qie/chain.ts
// Proof of what this reads on mainnet: PROOF.md and https://kinline-eta.vercel.app/proof (every transaction, recompute commands).
// The single QIE adapter module for chain constants: the viem chain definition and the OFFICIAL address map.
// Addresses are hard-coded and checksummed; nothing in the project looks a token up by symbol (lookalikes exist).
import { defineChain, type Address } from "viem";

export const QIE_RPC_URL = "https://rpc5mainnet.qie.digital";
export const QIE_EXPLORER_URL = "https://mainnet.qie.digital";
export const QIE_CHAIN_ID = 1990;

export const qieMainnet = defineChain({
  id: QIE_CHAIN_ID,
  name: "QIE Mainnet",
  nativeCurrency: { name: "QIE", symbol: "QIE", decimals: 18 },
  rpcUrls: { default: { http: [QIE_RPC_URL] } },
  blockExplorers: { default: { name: "QIE Explorer", url: QIE_EXPLORER_URL } },
});

export const OFFICIAL = {
  QUSDC: "0x3F43DA82eC9A4f5285F10FaF1F26EcA7319E5DA5",
  qQUSDC: "0x3EcD3b3fa22Cc251301BA78F4Ba014f78B6FE542",
  qWQIE: "0x25A9bD97C90161A622a75A4Fd87ea0e7507324CA",
  COMPTROLLER: "0x69a31E3D361C69B37463aa67Ef93067dC760fBD4",
  ROUTER: "0x08cd2e72e156D8563B4351eb4065C262A9f553Ef",
  FACTORY: "0x8E23128a5511223bE6c0d64106e2D4508C08398C",
  WQIE: "0x0087904D95BEe9E5F24dc8852804b547981A9139",
  PAIR_WQIE_QUSDC: "0x73a3cCF7da7e473ed2e9994aE764f0E30f4e4DFe",
  FEED_QIE_USD: "0x3Bc617cF3A4Bb77003e4c556B87b13D556903D17",
} as const satisfies Record<string, Address>;

export function explorerTx(hash: string): string {
  return `${QIE_EXPLORER_URL}/tx/${hash}`;
}

export function explorerAddress(address: string): string {
  return `${QIE_EXPLORER_URL}/address/${address}`;
}
