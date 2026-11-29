// File: web/test/wire-w1-blockscout-page.test.ts
// Wire W-1: the live explorer returns at most 500 rows per getLogs call (page and offset are ignored). A 500-row
// window must be continued from its last block, never read as complete. Red against PAGE_SIZE = 1000.
import { afterEach, describe, expect, it, vi } from "vitest";
import { getLogs, PAGE_SIZE } from "@adapters/qie/blockscout";

const ADDR = "0x3EcD3b3fa22Cc251301BA78F4Ba014f78B6FE542";
const row = (block: number, i: number) => ({ address: ADDR, topics: ["0x01"], data: "0x", blockNumber: `0x${block.toString(16)}`, transactionHash: `0x${block}-${i}`, logIndex: `0x${i.toString(16)}`, timeStamp: "0x1" });
const json = (body: unknown) => new Response(JSON.stringify(body), { status: 200 });

afterEach(() => vi.unstubAllGlobals());

describe("blockscout window continuation (W-1)", () => {
  it("the page size equals the live cap of 500", () => {
    expect(PAGE_SIZE).toBe(500);
  });
  it("a full 500-row window is continued and the union is returned, de-duplicated", async () => {
    const first = Array.from({ length: 500 }, (_, i) => row(100 + Math.floor(i / 5), i)); // blocks 100..199, last block 199
    const second = [row(199, 495), row(200, 0), row(201, 0)]; // overlaps the last block, then two new rows
    const fetchMock = vi.fn(async (url: string) => (url.includes("fromBlock=0&") ? json({ status: "1", message: "OK", result: first }) : json({ status: "1", message: "OK", result: second })));
    vi.stubGlobal("fetch", fetchMock);
    const logs = await getLogs({ address: ADDR, topic0: "0x01", fromBlock: 0, toBlock: 300 });
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(logs).toHaveLength(502); // 500 + the two new ones, the overlapping row de-duplicated
  });
  it("a window shorter than 500 rows ends the read", async () => {
    const fetchMock = vi.fn(async () => json({ status: "1", message: "OK", result: [row(5, 0), row(6, 0)] }));
    vi.stubGlobal("fetch", fetchMock);
    expect(await getLogs({ address: ADDR, topic0: "0x01", fromBlock: 0, toBlock: 10 })).toHaveLength(2);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });
});
