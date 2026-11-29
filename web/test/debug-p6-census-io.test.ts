// File: web/test/debug-p6-census-io.test.ts
// Phase 6 regression for the census I/O shell and route (B-2, B-11, N-1, N-2, N-3, N-5). No network: fetch and the chain client are stubbed.
import { encodeAbiParameters, encodeEventTopics, type Address } from "viem";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { kinVaultAbi } from "@shared/kinvault-abi";

const chain = vi.hoisted(() => ({
  getBlockNumber: vi.fn<() => Promise<bigint>>(),
  readContract: vi.fn<(args: { functionName: string; blockNumber?: bigint }) => Promise<unknown>>(),
}));

vi.mock("../lib/chain", async (importOriginal) => ({ ...(await importOriginal<object>()), publicClient: chain }));

const JUDGE: Address = "0x00000000000000000000000000000000000000a1";
const TEAM_BACKER: Address = "0xc4Bd90e6b3F7ba72579C708a5c2AA08b28ed034D";
const DUST_DRIP = "0x38221eadf75924cb3efc15fd5e7d8e575a27961d";
const RATE_LIMITED = { status: "0", message: "NOTOK", result: "Max rate limit reached" };

const pledgeTopics = encodeEventTopics({ abi: kinVaultAbi, eventName: "Pledged", args: { borrower: JUDGE, backer: TEAM_BACKER } });
const pledgeLog = {
  address: "0xedf560be4cd840f4cf1b31f980567e9ee9d67873", topics: pledgeTopics,
  data: encodeAbiParameters([{ type: "uint256" }, { type: "uint256" }], [100_000n, 1n]),
  blockNumber: "0x10", transactionHash: `0x${"ab".repeat(32)}`, logIndex: "0x0", timeStamp: "0x0",
};

type TxlistAnswer = { status: number; body: unknown } | "hang";
let txlist: TxlistAnswer = { status: 200, body: { status: "1", message: "OK", result: [] } };
const signals: AbortSignal[] = [];

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });
}

function fakeFetch(input: string | URL | Request, init?: RequestInit): Promise<Response> {
  const url = String(input);
  if (init?.signal) signals.push(init.signal);
  if (url.includes("module=logs")) {
    return Promise.resolve(url.includes(`topic0=${pledgeTopics[0]}`) ? json({ status: "1", message: "OK", result: [pledgeLog] }) : json({ status: "0", message: "No logs found", result: [] }));
  }
  if (txlist === "hang") return new Promise<Response>(() => undefined);
  return Promise.resolve(json(txlist.body, txlist.status));
}

const fundedByDust = { status: 200, body: { status: "1", message: "OK", result: [{ from: DUST_DRIP, to: JUDGE, value: "30000000000000000", isError: "0" }] } };

async function freshCensusModule() {
  vi.resetModules();
  return import("../lib/census");
}

beforeEach(() => {
  signals.length = 0;
  txlist = fundedByDust;
  chain.getBlockNumber.mockReset().mockResolvedValue(1000n);
  chain.readContract.mockReset().mockImplementation(async ({ functionName }) => (functionName === "pledges" ? [TEAM_BACKER, 1n, 9_999_999_999n, 0n, true] : 0n));
  vi.stubGlobal("fetch", vi.fn(fakeFetch));
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("census funding lookups fail closed (B-2)", () => {
  it("a judge wallet funded by the TEAM dust drip is tier B, external stays 0", async () => {
    const { getCensus } = await freshCensusModule();
    const { census, stale } = await getCensus();
    expect(stale).toBe(false);
    expect(census.kinline.tierB).toBe(1);
    expect(census.kinline.externalCount).toBe(0);
  });
  it("a rate-limited txlist answer with HTTP 200 makes getCensus throw when there is no earlier snapshot", async () => {
    txlist = { status: 200, body: RATE_LIMITED };
    const { getCensus } = await freshCensusModule();
    await expect(getCensus()).rejects.toThrow(/funding lookup/);
  });
  it("an HTTP 429 on txlist also throws instead of counting the wallet as external", async () => {
    txlist = { status: 429, body: {} };
    const { getCensus } = await freshCensusModule();
    await expect(getCensus()).rejects.toThrow(/HTTP 429/);
  });
  it("with an earlier good snapshot, a failed lookup serves that snapshot marked stale, never a downgraded tier", async () => {
    const { getCensus } = await freshCensusModule();
    await getCensus();
    vi.spyOn(Date, "now").mockReturnValue(Date.now() + 120_000);
    txlist = { status: 200, body: RATE_LIMITED };
    const { census, stale } = await getCensus();
    expect(stale).toBe(true);
    expect(census.kinline.externalCount).toBe(0);
    expect(census.kinline.tierB).toBe(1);
  });
  it("'No transactions found' is a real empty answer: the wallet is then genuinely external", async () => {
    txlist = { status: 200, body: { status: "0", message: "No transactions found", result: [] } };
    const { getCensus } = await freshCensusModule();
    const { census } = await getCensus();
    expect(census.external).toEqual([JUDGE]);
  });
  it("pledges are read at the pinned block, like the debts (N-5)", async () => {
    const { getCensus } = await freshCensusModule();
    await getCensus();
    const pledgeReads = chain.readContract.mock.calls.filter(([a]) => a.functionName === "pledges");
    expect(pledgeReads.length).toBeGreaterThan(0);
    expect(pledgeReads.every(([a]) => a.blockNumber === 1000n)).toBe(true);
  });
});

describe("census compute is bounded and single-flight (B-11)", () => {
  it("a hung explorer makes getCensus reject within the deadline and aborts every request", async () => {
    txlist = "hang";
    const { getCensus } = await freshCensusModule();
    const started = Date.now();
    await expect(getCensus({ deadlineMs: 150 })).rejects.toThrow(/longer than 150 ms/);
    expect(Date.now() - started).toBeLessThan(2_000);
    expect(signals.length).toBeGreaterThan(0);
    expect(signals.every((s) => s.aborted)).toBe(true);
  });
  it("a hung explorer with an earlier snapshot serves it stale within the deadline", async () => {
    const { getCensus } = await freshCensusModule();
    await getCensus();
    vi.spyOn(Date, "now").mockReturnValue(Date.now() + 120_000);
    txlist = "hang";
    expect((await getCensus({ deadlineMs: 150 })).stale).toBe(true);
  });
  it("two concurrent cold calls share one compute", async () => {
    const { getCensus } = await freshCensusModule();
    const [a, b] = await Promise.all([getCensus(), getCensus()]);
    expect(chain.getBlockNumber).toHaveBeenCalledTimes(1);
    expect(a.census).toBe(b.census);
  });
});

describe("GET /api/census (N-1, N-2)", () => {
  async function freshRoute() {
    vi.resetModules();
    return import("../app/api/census/route");
  }
  it("a 503 carries a fixed message and no error detail", async () => {
    txlist = { status: 200, body: RATE_LIMITED };
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    const { GET } = await freshRoute();
    const res = await GET();
    expect(res.status).toBe(503);
    const body = (await res.json()) as Record<string, unknown>;
    expect(body.detail).toBeUndefined();
    expect(JSON.stringify(body)).not.toContain("rate limit");
  });
  it("a fresh census is CDN-cacheable, a stale one is no-store", async () => {
    const { GET } = await freshRoute();
    const fresh = await GET();
    expect(fresh.headers.get("cache-control")).toContain("s-maxage=30");
    vi.spyOn(Date, "now").mockReturnValue(Date.now() + 120_000);
    txlist = { status: 200, body: RATE_LIMITED };
    const stale = await GET();
    expect(((await stale.json()) as { stale: boolean }).stale).toBe(true);
    expect(stale.headers.get("cache-control")).toBe("no-store");
  });
});

describe("blockscout paging (N-3)", () => {
  it("throws instead of truncating when one block holds a full page of logs", async () => {
    const full = Array.from({ length: 1000 }, (_, i) => ({ ...pledgeLog, logIndex: `0x${i.toString(16)}`, blockNumber: "0x5" }));
    vi.stubGlobal("fetch", vi.fn(async () => json({ status: "1", message: "OK", result: full })));
    const { getLogs } = await import("@adapters/qie/blockscout");
    await expect(getLogs({ address: pledgeLog.address, topic0: "0x01", fromBlock: 5, toBlock: 10 })).rejects.toThrow(/refusing to truncate/);
  });
});
