// File: scripts/keeper/wire-w2-rpc.test.ts
// Wire W-2: the keeper RPC list and a REAL failover run against a locally simulated dead primary.
import { strict as assert } from "node:assert";
import { test } from "node:test";
import { createServer } from "node:http";
import { createPublicClient, fallback, http } from "viem";
import { keeperRpcUrls, OFFICIAL_RPCS } from "./rpc";

test("unset env gives the three official nodes", () => {
  assert.deepEqual(keeperRpcUrls({}), [...OFFICIAL_RPCS]);
});
test("an official primary keeps its place and the others follow", () => {
  assert.deepEqual(keeperRpcUrls({ QIE_RPC_URL: "https://rpc1mainnet.qie.digital/" }), ["https://rpc1mainnet.qie.digital", OFFICIAL_RPCS[0], OFFICIAL_RPCS[2]]);
});
test("a local stub is never given mainnet fallbacks", () => {
  assert.deepEqual(keeperRpcUrls({ QIE_RPC_URL: "http://127.0.0.1:8545" }), ["http://127.0.0.1:8545"]);
});
test("an explicit list wins and is used exactly", () => {
  assert.deepEqual(keeperRpcUrls({ QIE_RPC_URLS: "http://a, http://b ,http://a", QIE_RPC_URL: "http://z" }), ["http://a", "http://b"]);
});

/** A node that answers every request with HTTP 500. */
function deadNode(): Promise<{ url: string; close: () => Promise<void> }> {
  return new Promise((resolve) => {
    const server = createServer((_req, res) => { res.statusCode = 500; res.end("down"); });
    server.listen(0, "127.0.0.1", () => {
      const port = (server.address() as { port: number }).port;
      resolve({ url: `http://127.0.0.1:${port}`, close: () => new Promise((r) => server.close(() => r())) });
    });
  });
}

test("LIVE: with the primary dead (local 500 node) the keeper client still reads chain 1990 from the next node", { skip: process.env.RUN_LIVE !== "1" }, async () => {
  const dead = await deadNode();
  try {
    const urls = keeperRpcUrls({ QIE_RPC_URLS: [dead.url, ...OFFICIAL_RPCS].join(",") });
    const client = createPublicClient({ transport: fallback(urls.map((u) => http(u, { timeout: 8_000, retryCount: 0 }))) });
    assert.equal(await client.getChainId(), 1990);
    assert.ok((await client.getBlockNumber()) > 12_000_000n);
  } finally {
    await dead.close();
  }
});
