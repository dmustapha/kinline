// File: web/test/debug-p6-dust-ledger.test.ts
// Debug phase 6 (B-1, N-7, B-7): the dust ledger fails closed on any explorer answer that is not a clear transfer list,
// skips contract-creation items, and counts this instance's sends by tx hash until the explorer indexes them.
import { afterEach, describe, expect, it, vi } from "vitest";
import { LEDGER_PAGE_SIZE, loadDripState, rememberSend, stateFromTransfers, transfersFromBody } from "../lib/dust-ledger";

const DUST = "0x00000000000000000000000000000000000d0575";
const VISITOR = "0x00000000000000000000000000000000000000b1";
const DRIP = "30000000000000000";

function explorerAnswers(body: unknown) {
  vi.stubGlobal("fetch", async () => Response.json(body));
}

afterEach(() => vi.unstubAllGlobals());

describe("dust ledger fails closed (B-1)", () => {
  it("loadDripState throws when the explorer answers 200 with result null or a string", async () => {
    explorerAnswers({ status: "0", message: "NOTOK", result: "Max rate limit reached" });
    await expect(loadDripState(DUST, "http://explorer")).rejects.toThrow();
    explorerAnswers({ status: "0", message: "Error", result: null });
    await expect(loadDripState(DUST, "http://explorer")).rejects.toThrow();
    explorerAnswers({});
    await expect(loadDripState(DUST, "http://explorer")).rejects.toThrow();
  });
  it("loadDripState throws on a non-JSON body", async () => {
    vi.stubGlobal("fetch", async () => new Response("<html>busy</html>", { status: 200 }));
    await expect(loadDripState(DUST, "http://explorer")).rejects.toThrow();
  });
  it("accepts Blockscout's explicit empty answer and a real array", () => {
    expect(transfersFromBody({ status: "0", message: "No transactions found", result: [] })).toEqual([]);
    expect(transfersFromBody({ status: "0", message: "No transactions found", result: null })).toEqual([]);
    expect(transfersFromBody({ status: "1", message: "OK", result: [] })).toEqual([]);
  });
  it("refuses a full page, because the history may be longer (N-7)", () => {
    const full = Array.from({ length: LEDGER_PAGE_SIZE }, () => ({ from: DUST, to: VISITOR, value: "1", hash: "0x1" }));
    expect(() => transfersFromBody({ status: "1", result: full })).toThrow(/full/);
  });
});

describe("dust ledger items (N-7)", () => {
  it("skips an outgoing contract creation (empty `to`) instead of throwing", () => {
    const state = stateFromTransfers(DUST, [
      { from: DUST, to: "", value: DRIP, hash: "0xc1" },
      { from: DUST, to: VISITOR, value: DRIP, hash: "0xc2" },
    ]);
    expect(state.totalWei).toBe(BigInt(DRIP));
  });
});

describe("in-instance sends are counted by tx hash (B-7)", () => {
  it("a remembered send counts while unindexed and is not double counted once indexed", async () => {
    const hash = `0x${"ab".repeat(32)}`;
    rememberSend(VISITOR, BigInt(DRIP), hash);
    explorerAnswers({ status: "0", message: "No transactions found", result: [] });
    expect((await loadDripState(DUST, "http://explorer")).dripped[VISITOR]).toBe(BigInt(DRIP));
    explorerAnswers({ status: "1", message: "OK", result: [{ from: DUST, to: VISITOR, value: DRIP, isError: "0", hash: hash.toUpperCase().replace("0X", "0x") }] });
    const indexed = await loadDripState(DUST, "http://explorer");
    expect(indexed.dripped[VISITOR]).toBe(BigInt(DRIP));
    expect(indexed.totalWei).toBe(BigInt(DRIP));
  });
});
