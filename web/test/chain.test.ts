// File: web/test/chain.test.ts
import { describe, expect, it } from "vitest";
import { RPC_FALLBACKS, rpcUrlList } from "../lib/chain";

describe("rpc failover list", () => {
  it("puts the configured URL first and keeps all three public RPCs", () => {
    const list = rpcUrlList("https://example.test/rpc");
    expect(list[0]).toBe("https://example.test/rpc");
    expect(list).toHaveLength(4);
    for (const url of RPC_FALLBACKS) expect(list).toContain(url);
  });

  it("does not repeat the primary when it is already a public RPC", () => {
    const list = rpcUrlList("https://rpc1mainnet.qie.digital/");
    expect(list[0]).toBe("https://rpc1mainnet.qie.digital");
    expect(list).toHaveLength(3);
  });

  it("falls back to the public list when the configured URL is empty", () => {
    expect(rpcUrlList("  ")).toEqual([...RPC_FALLBACKS]);
  });
});
