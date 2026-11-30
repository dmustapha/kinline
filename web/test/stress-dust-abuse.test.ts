// File: web/test/stress-dust-abuse.test.ts
// hackathon-stress backend abuse suite for POST /api/dust (DH-10, WH-4). The REAL route module runs against a FAKE
// chain double and a FAKE explorer (fetch is stubbed): no network, no mainnet, and a throwaway key that holds nothing
// anywhere. The fake chain behaves like a node where it matters for money: a signed transaction carries a nonce,
// a nonce can be mined once, a second transaction with a used nonce is refused, and the sender's nonce is visible.
// Several "server instances" are separate module loads (vi.resetModules), each with its own in-memory ledger, queue
// and rate limiter, sharing one chain and one (lagging) explorer: the multi-instance race the B-5 residual names.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { parseTransaction, toHex } from "viem";
import { privateKeyToAccount } from "viem/accounts";

const TEST_KEY: `0x${string}` = `0x${"44".repeat(32)}`;
const DUST = privateKeyToAccount(TEST_KEY).address.toLowerCase();
const DRIP = 30_000_000_000_000_000n;
const CAP = 300_000_000_000_000_000n;
const HASH0 = `0x${"cd".repeat(32)}`;
const addr = (n: number) => `0x${(0xa0000 + n).toString(16).padStart(40, "0")}`;

interface Chain {
  nonce: number; // mined transactions from the dust wallet
  balances: Map<string, bigint>;
  sent: { to: string; value: bigint; nonce: number }[];
  explorerItems: { from: string; to: string; value: string; hash: string; isError: string }[];
  explorerBody: unknown | null; // when set, the explorer answers this instead of the list
  gasPrice: bigint;
  rejectedNonce: number;
  staleCountReads: number; // the next N nonce reads come from a node one block behind (a lagging RPC)
}
let chain: Chain;

const BLOCK = { number: "0x1", hash: HASH0, parentHash: HASH0, timestamp: "0x1", transactions: [], gasLimit: "0x1", gasUsed: "0x0", nonce: "0x0000000000000000", difficulty: "0x0", miner: HASH0.slice(0, 42), extraData: "0x", logsBloom: "0x", sha3Uncles: HASH0, stateRoot: HASH0, transactionsRoot: HASH0, receiptsRoot: HASH0, size: "0x1", uncles: [] };

function rpc(method: string, params: unknown[]): unknown {
  switch (method) {
    case "eth_getBalance": {
      const a = (params[0] as string).toLowerCase();
      if (a === DUST) return toHex(35n * 10n ** 16n - BigInt(chain.sent.length) * DRIP);
      return toHex(chain.balances.get(a) ?? 0n);
    }
    case "eth_getCode": return "0x";
    case "eth_getTransactionCount":
      if (chain.staleCountReads > 0) { chain.staleCountReads--; return toHex(chain.nonce - 1); }
      return toHex(chain.nonce);
    case "eth_gasPrice": return toHex(chain.gasPrice);
    case "eth_chainId": return "0x7c6";
    case "eth_getBlockByNumber": return BLOCK;
    case "eth_sendRawTransaction": {
      const tx = parseTransaction(params[0] as `0x${string}`);
      if ((tx.nonce ?? 0) !== chain.nonce) { chain.rejectedNonce++; throw new Error("nonce too low"); }
      chain.nonce++;
      const to = String(tx.to).toLowerCase();
      chain.balances.set(to, (chain.balances.get(to) ?? 0n) + (tx.value ?? 0n));
      chain.sent.push({ to, value: tx.value ?? 0n, nonce: tx.nonce ?? 0 });
      return `0x${(chain.sent.length).toString(16).padStart(64, "0")}`;
    }
    default: throw new Error(`fake chain: unhandled ${method}`);
  }
}

async function fakeFetch(input: unknown, init?: { body?: string }): Promise<Response> {
  if (String(input).includes("/api?module=account")) {
    if (chain.explorerBody !== null) return chain.explorerBody instanceof Response ? chain.explorerBody : Response.json(chain.explorerBody);
    return Response.json(chain.explorerItems.length ? { status: "1", message: "OK", result: chain.explorerItems } : { status: "0", message: "No transactions found", result: [] });
  }
  const parsed = JSON.parse(init?.body ?? "{}");
  const one = (r: { id: number; method: string; params: unknown[] }) => {
    try {
      return { jsonrpc: "2.0", id: r.id, result: rpc(r.method, r.params) };
    } catch (err) {
      return { jsonrpc: "2.0", id: r.id, error: { code: -32000, message: (err as Error).message } };
    }
  };
  return Response.json(Array.isArray(parsed) ? parsed.map(one) : one(parsed));
}

type Post = (body: string, headers?: Record<string, string>) => Promise<{ status: number; body: Record<string, unknown>; raw: string; headers: Headers }>;

/** One server instance: a fresh load of the real route module (its own ledger memory, queue and rate limiter). */
async function instance(): Promise<Post> {
  vi.resetModules();
  const { POST } = await import("../app/api/dust/route");
  return async (body, headers = {}) => {
    const res = await POST(new Request("http://local/api/dust", { method: "POST", headers: { "content-type": "application/json", ...headers }, body }));
    const raw = await res.text();
    let parsed: Record<string, unknown> = {};
    try { parsed = JSON.parse(raw) as Record<string, unknown>; } catch { /* non-JSON is itself a finding, asserted below */ }
    return { status: res.status, body: parsed, raw, headers: res.headers };
  };
}

let ip = 0;
const fresh = () => ({ "x-forwarded-for": `10.9.${(++ip >> 8) & 255}.${ip & 255}` });
const drip = (post: Post, address: string, headers = fresh()) => post(JSON.stringify({ address }), headers);
const totalSent = () => chain.sent.reduce((s, t) => s + t.value, 0n);

/** n earlier drips that the explorer HAS indexed (the history before the attack) and that the chain nonce counts. */
function history(n: number) {
  for (let i = 0; i < n; i++) {
    const to = addr(9000 + i);
    chain.explorerItems.push({ from: DUST, to, value: DRIP.toString(), hash: `0x${(0xf000 + i).toString(16).padStart(64, "0")}`, isError: "0" });
    chain.sent.push({ to, value: DRIP, nonce: i });
    chain.balances.set(to, DRIP);
  }
  chain.nonce = n;
}

beforeEach(() => {
  chain = { nonce: 0, balances: new Map(), sent: [], explorerItems: [], explorerBody: null, gasPrice: 1_100_000_000n, rejectedNonce: 0, staleCountReads: 0 };
  vi.stubGlobal("fetch", fakeFetch);
  vi.stubEnv("DUST_PRIVATE_KEY", TEST_KEY);
  vi.stubEnv("DRIP_ENABLED", "true");
  vi.stubEnv("DRIP_TOTAL_CAP_QIE", "0.30");
});
afterEach(() => { vi.unstubAllGlobals(); vi.unstubAllEnvs(); });

describe("ST-DUST-1 total cap across instances inside the explorer indexing lag (spine)", () => {
  it("two instances that both see a lagging ledger cannot push the total past 0.30 QIE", async () => {
    history(9); // 0.27 QIE out, indexed; the explorer will NOT index anything sent from here on (the lag)
    const a = await instance();
    const b = await instance();
    const first = await drip(a, addr(1));
    expect(first.status).toBe(200); // the tenth drip is inside the cap
    const second = await drip(b, addr(2)); // instance B: its ledger is the lagging explorer, it never saw A's send
    expect([second.status, second.body.reason]).toEqual([503, "TOTAL_CAP_REACHED"]);
    expect(totalSent()).toBeLessThanOrEqual(CAP);
    expect(chain.sent).toHaveLength(10);
  });

  it("ST-DUST-1b: an instance whose nonce read is one block stale cannot sign a fresher nonce past the cap", async () => {
    history(10); // ten drips mined (0.30 QIE, the cap), but the explorer shows only nine of them (the lag)
    chain.explorerItems.pop();
    chain.staleCountReads = 2; // this request's latest and pending reads come from a node that has not seen the tenth
    const post = await instance();
    const r = await drip(post, addr(3));
    expect(chain.sent).toHaveLength(10); // nothing new was mined
    expect(totalSent()).toBeLessThanOrEqual(CAP);
    expect(r.status).not.toBe(200);
  });

  it("a burst of 40 fresh addresses spread over 4 instances, all during the lag, never sends past the cap", async () => {
    history(3);
    const posts = [await instance(), await instance(), await instance(), await instance()];
    const results = await Promise.all(Array.from({ length: 40 }, (_, i) => drip(posts[i % 4]!, addr(100 + i))));
    expect(totalSent()).toBeLessThanOrEqual(CAP);
    expect(chain.sent.length).toBeLessThanOrEqual(10);
    const ok = results.filter((r) => r.status === 200).length;
    expect(ok).toBe(chain.sent.length - 3); // every 200 is a mined drip, no phantom success
    for (const r of results) expect([200, 409, 429, 502, 503]).toContain(r.status);
  });
});

describe("drain attempts through one instance", () => {
  it("30 fresh addresses with rotating x-forwarded-for drain at most the advertised 0.30 QIE and no address twice", async () => {
    const post = await instance();
    for (let i = 0; i < 30; i++) await drip(post, addr(200 + i));
    expect(totalSent()).toBe(CAP);
    expect(new Set(chain.sent.map((s) => s.to)).size).toBe(chain.sent.length);
  });

  it("the same address replayed 8 times concurrently gets one drip", async () => {
    const post = await instance();
    const rs = await Promise.all(Array.from({ length: 8 }, () => drip(post, addr(300))));
    expect(rs.filter((r) => r.status === 200)).toHaveLength(1);
    expect(chain.sent).toHaveLength(1);
  });

  it("the same address on two instances inside the lag: the second is refused because the chain shows the balance", async () => {
    const a = await instance();
    const b = await instance();
    expect((await drip(a, addr(301))).status).toBe(200);
    const again = await drip(b, addr(301));
    expect(again.body.reason).toBe("ALREADY_HAS_GAS");
    expect(chain.sent).toHaveLength(1);
  });

  it("a DRIP_TOTAL_CAP_QIE above the ceiling is clamped, so a typo cannot lift the drain bound", async () => {
    vi.stubEnv("DRIP_TOTAL_CAP_QIE", "30");
    const post = await instance();
    for (let i = 0; i < 15; i++) await drip(post, addr(400 + i));
    expect(totalSent()).toBe(CAP);
  });
});

describe("ST-DUST-2 malformed and oversized requests", () => {
  it("refuses oversized bodies before parsing and sends nothing", async () => {
    const post = await instance();
    const big = JSON.stringify({ address: addr(1), pad: "x".repeat(100_000) });
    const r1 = await post(big, fresh());
    expect([r1.status, r1.body.reason]).toEqual([400, "BAD_REQUEST"]);
    const r2 = await post(JSON.stringify({ address: addr(2) }), { ...fresh(), "content-length": "50000000" });
    expect([r2.status, r2.body.reason]).toEqual([400, "BAD_REQUEST"]);
    expect(chain.sent).toHaveLength(0);
  });

  it("fuzzed bodies and addresses never send and always answer JSON with a known reason", async () => {
    const post = await instance();
    const seeds = ["", "{", "null", "[]", "1", "\"0x\"", "{\"address\":null}", "{\"address\":123}", "{\"address\":[\"0x\"]}", "{\"address\":{}}",
      "{\"address\":\"0x0000000000000000000000000000000000000000\"}", "{\"address\":\"0X00000000000000000000000000000000000a0001\"}",
      "{\"address\":\" 0x00000000000000000000000000000000000a0001\"}", "{\"address\":\"0x00000000000000000000000000000000000a00011\"}",
      "{\"address\":\"0xAbCdEf0000000000000000000000000000000001\"}", "{\"address\":\"<script>alert(1)</script>\"}", "{\"address\":\"0x١٢\"}",
      "{\"__proto__\":{\"address\":\"0x00000000000000000000000000000000000a0001\"}}"];
    let rnd = 7;
    const next = () => (rnd = (rnd * 1103515245 + 12345) & 0x7fffffff);
    for (let i = 0; i < 200; i++) {
      const len = next() % 50;
      let s = "0x";
      for (let j = 0; j < len; j++) s += "0123456789abcdefgABCDEFxyz!".charAt(next() % 27);
      if (s.length !== 42) seeds.push(JSON.stringify({ address: s }));
    }
    for (const body of seeds) {
      const r = await post(body, fresh());
      expect(r.status, body).toBe(400);
      expect(["BAD_REQUEST", "INVALID_ADDRESS"], body).toContain(r.body.reason);
      expect(r.raw).not.toMatch(/at \w+ \(|node_modules|stack/i);
    }
    expect(chain.sent).toHaveLength(0);
  });

  it("no response ever carries the key, in any outcome", async () => {
    const post = await instance();
    const outs = [await drip(post, addr(500)), await drip(post, addr(500)), await post("{", fresh())];
    chain.explorerBody = { status: "0", message: "NOTOK", result: "Max rate limit reached" };
    outs.push(await drip(post, addr(501)));
    chain.explorerBody = null;
    chain.gasPrice = 90_000_000_000n;
    outs.push(await drip(post, addr(502)));
    for (const o of outs) {
      expect(o.raw).not.toContain(TEST_KEY.slice(2));
      expect(o.raw).not.toContain("44444444");
    }
  });
});

describe("explorer and RPC garbage, Origin, replay", () => {
  it("explorer 200 with HTML, a string result or a full page fails closed (LEDGER_UNAVAILABLE)", async () => {
    const post = await instance();
    const bodies: unknown[] = [new Response("<html>502</html>", { status: 200 }), { status: "1", message: "OK", result: "oops" },
      { status: "1", message: "OK", result: Array.from({ length: 500 }, (_, i) => ({ from: DUST, to: addr(i), value: "1", hash: `0x${i}`, isError: "0" })) },
      new Response("busy", { status: 503 })];
    for (const b of bodies) {
      chain.explorerBody = b;
      const r = await drip(post, addr(600));
      expect([r.status, r.body.reason]).toEqual([503, "LEDGER_UNAVAILABLE"]);
    }
    expect(chain.sent).toHaveLength(0);
  });

  it("a cross-site Origin gets the same capped answer and no CORS grant (no cookie or session exists to ride)", async () => {
    const post = await instance();
    const r = await post(JSON.stringify({ address: addr(700) }), { ...fresh(), origin: "https://evil.example" });
    expect(r.status).toBe(200);
    expect(r.headers.get("access-control-allow-origin")).toBeNull();
    const replay = await post(JSON.stringify({ address: addr(700) }), { ...fresh(), origin: "https://evil.example" });
    expect(replay.body.reason).toBe("ALREADY_HAS_GAS");
    expect(chain.sent).toHaveLength(1);
  });

  it("a fee spike refuses before signing, whatever the caller", async () => {
    const post = await instance();
    chain.gasPrice = 6_000_000_000n;
    const r = await drip(post, addr(800));
    expect([r.status, r.body.reason]).toEqual([502, "SEND_FAILED"]);
    expect(chain.sent).toHaveLength(0);
  });
});
