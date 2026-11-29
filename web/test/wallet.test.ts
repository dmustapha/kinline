// File: web/test/wallet.test.ts
// The add-chain and switch flow against scripted fake providers (no browser, no key). The real QIE Wallet is UNVERIFIED (U2).
import { describe, expect, it } from "vitest";
import type { EIP1193Provider } from "viem";
import { ADD_CHAIN_PARAMS, WrongChainError, ensureChain1990 } from "../lib/wallet";
import { explainError } from "../lib/errors";

interface FakeOptions {
  chain: string;
  switchFails?: { code: number } | null;
  addFails?: { code?: number; message: string } | null;
  addSwitches?: boolean;
  switchAfterAddWorks?: boolean;
}

function fakeWallet(o: FakeOptions) {
  const calls: string[] = [];
  let chain = o.chain;
  let added = false;
  const provider = {
    request: async ({ method, params }: { method: string; params?: unknown }) => {
      calls.push(method);
      if (method === "eth_chainId") return chain;
      if (method === "wallet_switchEthereumChain") {
        if (!added && o.switchFails) throw Object.assign(new Error("Unrecognized chain"), o.switchFails);
        if (added && o.switchAfterAddWorks === false) return null;
        chain = (params as { chainId: string }[])[0]!.chainId;
        return null;
      }
      if (method === "wallet_addEthereumChain") {
        if (o.addFails) throw Object.assign(new Error(o.addFails.message), { code: o.addFails.code });
        added = true;
        if (o.addSwitches) chain = (params as { chainId: string }[])[0]!.chainId;
        return null;
      }
      throw new Error(`unexpected ${method}`);
    },
  } as unknown as EIP1193Provider;
  return { provider, calls };
}

describe("ensureChain1990", () => {
  it("does nothing when the wallet is already on 0x7c6", async () => {
    const w = fakeWallet({ chain: "0x7C6" });
    await ensureChain1990(w.provider);
    expect(w.calls).toEqual(["eth_chainId"]);
  });

  it("switches when the wallet already knows the chain", async () => {
    const w = fakeWallet({ chain: "0x1" });
    await ensureChain1990(w.provider);
    expect(w.calls).toContain("wallet_switchEthereumChain");
    expect(w.calls).not.toContain("wallet_addEthereumChain");
  });

  it("adds the chain after an unrecognised-chain error (4902) and ends on 0x7c6", async () => {
    const w = fakeWallet({ chain: "0x1", switchFails: { code: 4902 }, addSwitches: true });
    await ensureChain1990(w.provider);
    expect(w.calls.filter((c) => c === "wallet_addEthereumChain")).toHaveLength(1);
  });

  it("switches again when the wallet adds the chain without switching to it", async () => {
    const w = fakeWallet({ chain: "0x1", switchFails: { code: 4902 }, addSwitches: false });
    await ensureChain1990(w.provider);
    expect(w.calls.filter((c) => c === "wallet_switchEthereumChain")).toHaveLength(2);
  });

  it("never retries a user rejection and maps it to the plain sentence", async () => {
    const w = fakeWallet({ chain: "0x1", switchFails: { code: 4001 } });
    const err = await ensureChain1990(w.provider).catch((e: unknown) => e);
    expect(w.calls).not.toContain("wallet_addEthereumChain");
    expect(explainError(err).name).toBe("UserRejected");
  });

  it("fails with the wrong-chain sentence when the wallet never lands on 0x7c6", async () => {
    const w = fakeWallet({ chain: "0x1", switchFails: { code: 4902 }, addSwitches: false, switchAfterAddWorks: false });
    const err = await ensureChain1990(w.provider).catch((e: unknown) => e);
    expect(err).toBeInstanceOf(WrongChainError);
    expect(explainError(err).body).toContain("QIE Mainnet");
  });

  it("reports a wallet with no add-chain support in words, not an object", async () => {
    const w = fakeWallet({ chain: "0x1", switchFails: { code: 4902 }, addFails: { code: -32601, message: "method not supported" } });
    const err = await ensureChain1990(w.provider).catch((e: unknown) => e);
    expect(explainError(err).body).toMatch(/add the network by hand|Add QIE Mainnet/i);
  });

  it("sends the documented payload", () => {
    expect(ADD_CHAIN_PARAMS.chainId).toBe("0x7c6");
    expect(ADD_CHAIN_PARAMS.rpcUrls).toEqual(["https://rpc5mainnet.qie.digital"]);
    expect(ADD_CHAIN_PARAMS.blockExplorerUrls).toEqual(["https://mainnet.qie.digital"]);
    expect(ADD_CHAIN_PARAMS.nativeCurrency?.symbol).toBe("QIE");
  });
});
