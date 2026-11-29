// File: web/test/wire-w2-rpc-failover.live.test.ts
// Wire W-2: the web client (web/lib/chain.ts) fails over when the primary RPC is dead. The failure is simulated
// LOCALLY (a refused port, a node answering HTTP 500, a node answering garbage); nothing on the network is touched
// except, in the LIVE case, the two official fallbacks that the client is meant to reach.
import { createServer, type Server } from "node:http";
import { afterEach, describe, expect, it, vi } from "vitest";

const servers: Server[] = [];
afterEach(() => { servers.splice(0).forEach((s) => s.close()); vi.resetModules(); delete process.env.NEXT_PUBLIC_RPC_URL; });

function node(handler: (body: string) => { status: number; body: string }): Promise<string> {
  return new Promise((resolve) => {
    const s = createServer((req, res) => {
      let data = "";
      req.on("data", (c) => (data += c));
      req.on("end", () => { const r = handler(data); res.statusCode = r.status; res.setHeader("content-type", "application/json"); res.end(r.body); });
    });
    servers.push(s);
    s.listen(0, "127.0.0.1", () => resolve(`http://127.0.0.1:${(s.address() as { port: number }).port}`));
  });
}

async function chainWith(primary: string) {
  process.env.NEXT_PUBLIC_RPC_URL = primary;
  vi.resetModules();
  return import("../lib/chain");
}

describe("rpcUrlList", () => {
  it("puts the configured URL first and de-duplicates the official ones", async () => {
    const { rpcUrlList, RPC_FALLBACKS } = await import("../lib/chain");
    expect(rpcUrlList("http://x/")[0]).toBe("http://x");
    expect(rpcUrlList(RPC_FALLBACKS[0])).toEqual([...RPC_FALLBACKS]);
  });
});

describe("failover with a locally simulated dead primary", () => {
  const live = process.env.RUN_LIVE === "1" ? it : it.skip;
  live("LIVE: refused port as primary, read still succeeds from an official node", async () => {
    const { publicClient } = await chainWith("http://127.0.0.1:1");
    expect(await publicClient.getChainId()).toBe(1990);
    expect(await publicClient.getBlockNumber()).toBeGreaterThan(12_000_000n);
  });
  live("LIVE: primary answering HTTP 500, read still succeeds", async () => {
    const primary = await node(() => ({ status: 500, body: "down" }));
    const { publicClient } = await chainWith(primary);
    expect(await publicClient.getChainId()).toBe(1990);
  });
  live("LIVE: primary answering garbage with HTTP 200, read still succeeds", async () => {
    const primary = await node(() => ({ status: 200, body: "<html>not json</html>" }));
    const { publicClient } = await chainWith(primary);
    expect(await publicClient.getChainId()).toBe(1990);
  });
  live("LIVE: the real vault read (the app's own path) works with the primary dead", async () => {
    await chainWith("http://127.0.0.1:1");
    const { readParams } = await import("../lib/vault");
    const p = await readParams();
    expect(p.cooldown).toBe(3600n);
  });
});
