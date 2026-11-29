// File: web/test/debug-p6-dust-route.test.ts
// Debug phase 6 (B-1, B-4, B-5, B-6, B-7, B-9, B-10) at the route: POST /api/dust against a local fake chain and explorer.
// No network, no real key (a throwaway that holds nothing anywhere), no mainnet write.
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { toHex } from "viem";
import { privateKeyToAccount } from "viem/accounts";

const TEST_KEY: `0x${string}` = `0x${"33".repeat(32)}`;
const DUST = privateKeyToAccount(TEST_KEY).address.toLowerCase();
const HASH = `0x${"cd".repeat(32)}`;
const addr = (n: number) => `0x${n.toString(16).padStart(40, "0")}`;

interface Fake { explorer: unknown; pendingNonce: number; gasPrice: bigint; broadcastFails: boolean; codeFails: boolean }
let fake: Fake;
let broadcasts: number;
let post: (address: unknown, headers?: Record<string, string>) => Promise<{ status: number; body: Record<string, unknown> }>;

const BLOCK = { number: "0x1", hash: HASH, parentHash: HASH, timestamp: "0x1", transactions: [], gasLimit: "0x1", gasUsed: "0x0", nonce: "0x0000000000000000", difficulty: "0x0", miner: HASH.slice(0, 42), extraData: "0x", logsBloom: "0x", sha3Uncles: HASH, stateRoot: HASH, transactionsRoot: HASH, receiptsRoot: HASH, size: "0x1", uncles: [] };

function rpc(method: string, params: unknown[]): unknown {
  switch (method) {
    case "eth_getBalance": return (params[0] as string).toLowerCase() === DUST ? toHex(35n * 10n ** 16n) : "0x0";
    case "eth_getCode": if (fake.codeFails) throw new Error("rpc timeout"); return "0x";
    case "eth_getTransactionCount": return toHex(params[1] === "pending" ? fake.pendingNonce : 0);
    case "eth_gasPrice": return toHex(fake.gasPrice);
    case "eth_chainId": return "0x7c6";
    case "eth_getBlockByNumber": return BLOCK;
    case "eth_sendRawTransaction": broadcasts++; if (fake.broadcastFails) throw new Error("response lost"); return HASH;
    default: throw new Error(`fake chain: unhandled ${method}`);
  }
}

async function fakeFetch(input: unknown, init?: { body?: string }): Promise<Response> {
  if (String(input).includes("/api?module=account")) return Response.json(fake.explorer);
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

let callerSeq = 0;
const freshCaller = () => ({ "x-forwarded-for": `7.7.7.${++callerSeq}` });

beforeAll(async () => {
  const { POST } = await import("../app/api/dust/route");
  post = async (address, headers = freshCaller()) => {
    const res = await POST(new Request("http://local/api/dust", { method: "POST", headers: { "content-type": "application/json", ...headers }, body: JSON.stringify({ address }) }));
    return { status: res.status, body: (await res.json()) as Record<string, unknown> };
  };
});

beforeEach(() => {
  broadcasts = 0;
  fake = { explorer: { status: "0", message: "No transactions found", result: [] }, pendingNonce: 0, gasPrice: 1_100_000_000n, broadcastFails: false, codeFails: false };
  vi.stubGlobal("fetch", fakeFetch);
  vi.stubEnv("DUST_PRIVATE_KEY", TEST_KEY);
  vi.stubEnv("DRIP_ENABLED", "true");
  vi.stubEnv("DRIP_TOTAL_CAP_QIE", "0.30");
});
afterEach(() => { vi.unstubAllGlobals(); vi.unstubAllEnvs(); });

describe("POST /api/dust fails closed", () => {
  it("answers 503 LEDGER_UNAVAILABLE with JSON and broadcasts nothing when the explorer is rate limited (B-1, B-4)", async () => {
    fake.explorer = { status: "0", message: "NOTOK", result: "Max rate limit reached" };
    const r = await post(addr(0xb01));
    expect([r.status, r.body.reason]).toEqual([503, "LEDGER_UNAVAILABLE"]);
    expect(broadcasts).toBe(0);
  });
  it("answers 503 RPC_UNAVAILABLE when the contract check cannot be read (B-6)", async () => {
    fake.codeFails = true;
    const r = await post(addr(0xb02));
    expect([r.status, r.body.reason]).toEqual([503, "RPC_UNAVAILABLE"]);
    expect(broadcasts).toBe(0);
  });
  it("answers 409 BUSY_TRY_AGAIN while a drip is pending (B-5)", async () => {
    fake.pendingNonce = 1;
    const r = await post(addr(0xb03));
    expect([r.status, r.body.reason]).toEqual([409, "BUSY_TRY_AGAIN"]);
    expect(broadcasts).toBe(0);
  });
  it("refuses a mixed-case address with a wrong checksum before any read (B-8)", async () => {
    const r = await post("0xAbCdEf0000000000000000000000000000000001");
    expect([r.status, r.body.reason]).toEqual([400, "INVALID_ADDRESS"]);
  });
});

describe("POST /api/dust send outcomes", () => {
  it("a send that throws after broadcast still blocks a second drip to that address (B-7)", async () => {
    fake.broadcastFails = true;
    const a = addr(0xb04);
    const first = await post(a);
    expect([first.status, first.body.reason]).toEqual([502, "SEND_UNCERTAIN"]);
    expect(String(first.body.message)).not.toMatch(/Nothing was spent/);
    expect(String(first.body.txHash)).toMatch(/^0x[0-9a-f]{64}$/);
    const attempts = broadcasts;
    fake.broadcastFails = false;
    const second = await post(a);
    expect([second.status, second.body.reason]).toEqual([409, "ALREADY_DRIPPED"]);
    expect(broadcasts).toBe(attempts);
  });
  it("refuses to sign above the 5 gwei fee ceiling and says nothing was spent (B-10)", async () => {
    fake.gasPrice = 50_000_000_000n;
    const r = await post(addr(0xb05));
    expect([r.status, r.body.reason]).toEqual([502, "SEND_FAILED"]);
    expect(broadcasts).toBe(0);
  });
  it("a successful drip returns the hash of the signed transaction", async () => {
    const r = await post(addr(0xb06));
    expect(r.status).toBe(200);
    expect(String(r.body.txHash)).toMatch(/^0x[0-9a-f]{64}$/);
    expect(broadcasts).toBe(1);
  });
});

describe("POST /api/dust rate limiting (B-9)", () => {
  it("keeps header-less callers in a stricter shared bucket", async () => {
    const codes: number[] = [];
    for (let i = 0; i < 4; i++) codes.push((await post("nope", {})).status);
    expect(codes.filter((c) => c === 429)).toHaveLength(2);
  });
  it("a rotated first x-forwarded-for value does not escape the limit behind one proxy", async () => {
    const codes: number[] = [];
    for (let i = 0; i < 7; i++) codes.push((await post("nope", { "x-forwarded-for": `${i}.1.1.1, 8.8.4.4` })).status);
    expect(codes.filter((c) => c === 429)).toHaveLength(2);
  });
});
