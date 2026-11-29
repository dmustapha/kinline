// File: web/test/debug-p6-wallet-errors.test.ts
// F-16 (chain drift, silent restore), F-25 (insufficient funds, add-chain link only where it is the fix).
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { ChainMismatchError } from "viem";
import { describe, expect, it } from "vitest";
import type { EIP1193Provider } from "viem";
import { qieMainnet } from "@adapters/qie/chain";
import { explainError, needsManualAdd } from "../lib/errors";
import { isQieChain, restoreAccount } from "../lib/wallet";

function provider(accounts: string[], chain = "0x7c6"): EIP1193Provider {
  return {
    request: async ({ method }: { method: string }) => {
      if (method === "eth_accounts") return accounts;
      if (method === "eth_chainId") return chain;
      if (method === "eth_requestAccounts") throw new Error("must not prompt");
      throw new Error(`unexpected ${method}`);
    },
  } as unknown as EIP1193Provider;
}

describe("wallet drift and restore (F-16)", () => {
  it("a ChainMismatchError gets the wrong-network sentence, not 'Something went wrong'", () => {
    const e = explainError(new ChainMismatchError({ chain: qieMainnet, currentChainId: 1 }));
    expect(e.name).toBe("WrongChain");
    expect(e.body).toContain("QIE Mainnet");
  });

  it("restores an already-connected account without a prompt, and reports the chain", async () => {
    expect(await restoreAccount(provider(["0x6e0956A15994e964B558505820E433F3bda89363"]))).toEqual({ account: "0x6e0956A15994e964B558505820E433F3bda89363", onQie: true });
    expect((await restoreAccount(provider(["0x6e0956A15994e964B558505820E433F3bda89363"], "0x1")))?.onQie).toBe(false);
    expect(await restoreAccount(provider([]))).toBeNull();
  });

  it("recognises chain 1990 in any case", () => {
    expect(isQieChain("0x7C6")).toBe(true);
    expect(isQieChain("0x1")).toBe(false);
    expect(isQieChain(undefined)).toBe(false);
  });

  it("the provider listens to chainChanged and removes its listeners", () => {
    const src = readFileSync(resolve(__dirname, "../components/WalletProvider.tsx"), "utf8");
    expect(src).toContain('"chainChanged"');
    expect(src).toContain("removeListener");
    expect(src).toContain("restoreAccount(");
    const tx = readFileSync(resolve(__dirname, "../components/useTx.ts"), "utf8");
    expect(tx).toContain("ensureChain1990(provider)");
  });
});

describe("funds and connect copy (F-25)", () => {
  it("insufficient funds says so", () => {
    const e = explainError(new Error("insufficient funds for gas * price + value"));
    expect(e.name).toBe("InsufficientFunds");
    expect(e.body).toContain("does not hold enough QIE");
  });

  it("the add-by-hand link is offered only for network problems", () => {
    expect(needsManualAdd("WrongChain")).toBe(true);
    expect(needsManualAdd("AddChainUnsupported")).toBe(true);
    expect(needsManualAdd("UserRejected")).toBe(false);
    expect(needsManualAdd("NoWallet")).toBe(false);
    expect(needsManualAdd(null)).toBe(false);
  });
});
