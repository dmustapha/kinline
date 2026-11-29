// File: web/test/dust-route.test.ts
// POST /api/dust end to end with fetch replaced by a local fake chain and explorer: no network, no real key, no mainnet write.
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { toHex } from "viem";
import { privateKeyToAccount } from "viem/accounts";
import teamFile from "../../team-wallets.json";

const TEST_KEY: `0x${string}` = `0x${"22".repeat(32)}`; // throwaway, holds nothing anywhere
const DUST = privateKeyToAccount(TEST_KEY).address.toLowerCase();
const HASH = `0x${"cd".repeat(32)}`;
const TEAM_ADDR = (teamFile as { wallets: Array<{ address: string }> }).wallets[0]?.address ?? "";
const addr = (n: number) => `0x${n.toString(16).padStart(40, "0")}`;

let sends: number;
let contracts: Set<string>;
let post: (address: unknown, caller?: string) => Promise<{ status: number; body: Record<string, unknown> }>;

function rpc(method: string, params: unknown[]): unknown {
  switch (method) {
    case "eth_getBalance": return (params[0] as string).toLowerCase() === DUST ? toHex(35n * 10n ** 16n) : "0x0";
    case "eth_getCode": return contracts.has((params[0] as string).toLowerCase()) ? "0x6001" : "0x";
    case "eth_getTransactionCount": return "0x0";
    case "eth_gasPrice": return "0x1";
    case "eth_chainId": return "0x7c6";
    case "eth_getBlockByNumber": return { number: "0x1", hash: HASH, parentHash: HASH, timestamp: "0x1", transactions: [], gasLimit: "0x1", gasUsed: "0x0", nonce: "0x0000000000000000", difficulty: "0x0", miner: DUST, extraData: "0x", logsBloom: "0x", sha3Uncles: HASH, stateRoot: HASH, transactionsRoot: HASH, receiptsRoot: HASH, size: "0x1", uncles: [] };
    case "eth_sendRawTransaction": sends++; return HASH;
    default: throw new Error(`fake chain: unhandled ${method}`);
  }
}

function fakeFetch(input: unknown, init?: { body?: string }): Promise<Response> {
  const url = String(input);
  if (url.includes("/api?module=account")) return Promise.resolve(Response.json({ result: [] }));
  const parsed = JSON.parse(init?.body ?? "{}");
  const one = (r: { id: number; method: string; params: unknown[] }) => ({ jsonrpc: "2.0", id: r.id, result: rpc(r.method, r.params) });
  return Promise.resolve(Response.json(Array.isArray(parsed) ? parsed.map(one) : one(parsed)));
}

beforeAll(async () => {
  const { POST } = await import("../app/api/dust/route");
  post = async (address, caller = "9.9.9.9") => {
    const res = await POST(new Request("http://local/api/dust", { method: "POST", headers: { "content-type": "application/json", "x-forwarded-for": caller }, body: JSON.stringify({ address }) }));
    return { status: res.status, body: (await res.json()) as Record<string, unknown> };
  };
});

beforeEach(() => {
  sends = 0;
  contracts = new Set();
  vi.stubGlobal("fetch", fakeFetch);
  vi.stubEnv("DUST_PRIVATE_KEY", TEST_KEY);
  vi.stubEnv("DRIP_ENABLED", "true");
  vi.stubEnv("DRIP_TOTAL_CAP_QIE", "0.30");
});
afterEach(() => { vi.unstubAllGlobals(); vi.unstubAllEnvs(); });

describe("POST /api/dust", () => {
  it("answers 503 when no dust key is configured and sends nothing", async () => {
    vi.stubEnv("DUST_PRIVATE_KEY", "");
    expect((await post(addr(0xa01), "1.0.0.1")).status).toBe(503);
    expect(sends).toBe(0);
  });
  it("drips 0.03 QIE once (200), then 409 ALREADY_DRIPPED", async () => {
    const a = addr(0xa02);
    const first = await post(a, "1.0.0.2");
    expect(first.status).toBe(200);
    expect(first.body.amountWei).toBe("30000000000000000");
    const second = await post(a, "1.0.0.2");
    expect(second.status).toBe(409);
    expect(second.body.reason).toBe("ALREADY_DRIPPED");
    expect(sends).toBe(1);
  });
  it("refuses a TEAM address (403), a contract (403) and a malformed one (400) without sending", async () => {
    contracts.add(addr(0xa03));
    expect((await post(TEAM_ADDR, "1.0.0.3")).status).toBe(403);
    expect((await post(addr(0xa03), "1.0.0.3")).status).toBe(403);
    expect((await post("nope", "1.0.0.3")).status).toBe(400);
    expect(sends).toBe(0);
  });
  it("stops at the total cap with 503 TOTAL_CAP_REACHED", async () => {
    vi.stubEnv("DRIP_TOTAL_CAP_QIE", "0.06");
    // the earlier test already dripped 0.03 in this instance, so exactly one more fits
    expect((await post(addr(0xa04), "1.0.0.4")).status).toBe(200);
    const over = await post(addr(0xa05), "1.0.0.4");
    expect(over.status).toBe(503);
    expect(over.body.reason).toBe("TOTAL_CAP_REACHED");
    expect(sends).toBe(1);
  });
  it("answers 403 DISABLED when DRIP_ENABLED=false", async () => {
    vi.stubEnv("DRIP_ENABLED", "false");
    const r = await post(addr(0xa06), "1.0.0.5");
    expect([r.status, r.body.reason]).toEqual([403, "DISABLED"]);
    expect(sends).toBe(0);
  });
  it("rate limits one caller to five requests a minute (429)", async () => {
    const codes: number[] = [];
    for (let i = 0; i < 7; i++) codes.push((await post("nope", "1.0.0.6")).status);
    expect(codes.filter((c) => c === 429)).toHaveLength(2);
  });
});
