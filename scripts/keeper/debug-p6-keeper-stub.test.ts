// File: scripts/keeper/debug-p6-keeper-stub.test.ts
// Phase 6 regression tests (B-15, B-16, B-17, N-11, N-12). Runs the real keeper against a LOCAL stub JSON-RPC server.
// Never mainnet, never a real key. The keeper is unarmed except in the one B-15 case, which still only talks to the stub.
import { test } from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { createServer, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import { existsSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { decodeFunctionData, encodeFunctionResult, toHex } from "viem";
import { kinVaultAbi } from "../../shared/kinvault-abi";

const HERE = dirname(fileURLToPath(import.meta.url));
const TSX = join(HERE, "../../node_modules/.bin/tsx");
const VAULT = "0x00000000000000000000000000000000000000f1";
const OTHER_VAULT = "0x00000000000000000000000000000000000000f2";
const BORROWER = "0x00000000000000000000000000000000000000b1";
const TEST_KEY = `0x${"11".repeat(32)}`; // throwaway key, holds nothing anywhere
const HASH = `0x${"ab".repeat(32)}`;

interface Opts { balanceFails?: boolean; receiptNull?: boolean; firstPledgeEmpty?: boolean }
interface Stub { server: Server; url: string; methods: string[]; logRanges: { fromBlock: string; toBlock: string }[] }

function makeResult(o: Opts, st: { pledgeReads: number; logRanges: Stub["logRanges"] }) {
  return (method: string, params: unknown[]): unknown => {
    switch (method) {
      case "eth_chainId": return "0x7c6";
      case "eth_blockNumber": return "0x10";
      case "eth_getBalance": if (o.balanceFails) throw new Error("stub: getBalance down"); return toHex(10n ** 18n);
      case "eth_getLogs": st.logRanges.push(params[0] as { fromBlock: string; toBlock: string }); return [];
      case "eth_getBlockByNumber":
        return { number: "0x10", hash: HASH, parentHash: HASH, timestamp: toHex(1_000), transactions: [], gasLimit: "0x1", gasUsed: "0x0", nonce: "0x0000000000000000", difficulty: "0x0", totalDifficulty: "0x0", miner: VAULT, extraData: "0x", logsBloom: "0x", sha3Uncles: HASH, stateRoot: HASH, transactionsRoot: HASH, receiptsRoot: HASH, size: "0x1", uncles: [] };
      case "eth_call": return callResult((params[0] as { data: string }).data, o, st);
      case "eth_estimateGas": return "0x30000";
      case "eth_gasPrice": return "0x1";
      case "eth_getTransactionCount": return "0x0";
      case "eth_maxPriorityFeePerGas": return "0x1";
      case "eth_sendRawTransaction": return HASH;
      case "eth_getTransactionByHash":
        return { hash: HASH, blockHash: HASH, blockNumber: "0x11", transactionIndex: "0x0", from: VAULT, to: VAULT, value: "0x0", gas: "0x30000", gasPrice: "0x1", input: "0x", nonce: "0x0", type: "0x0", v: "0x1b", r: HASH, s: HASH };
      case "eth_getTransactionReceipt":
        if (o.receiptNull) return null;
        return { transactionHash: HASH, blockHash: HASH, blockNumber: "0x11", transactionIndex: "0x0", from: VAULT, to: VAULT, status: "0x1", gasUsed: "0x5208", cumulativeGasUsed: "0x5208", effectiveGasPrice: "0x1", logs: [], logsBloom: "0x", type: "0x0", contractAddress: null };
      default: throw new Error(`stub: unhandled ${method}`);
    }
  };
}

function callResult(data: string, o: Opts, st: { pledgeReads: number }): string {
  const { functionName } = decodeFunctionData({ abi: kinVaultAbi, data: data as `0x${string}` });
  if (functionName === "pledges") {
    st.pledgeReads += 1;
    const amount = o.firstPledgeEmpty && st.pledgeReads === 1 ? 0n : 500_000n;
    return encodeFunctionResult({ abi: kinVaultAbi, functionName, result: [VAULT, amount, 9_999, 0, true] });
  }
  if (functionName === "previewRescue") return encodeFunctionResult({ abi: kinVaultAbi, functionName, result: [900_000_000_000_000_000n, 60_000n, 30_000n, 1n, true] });
  return "0x";
}

async function startStub(o: Opts = {}): Promise<Stub> {
  const methods: string[] = [];
  const logRanges: Stub["logRanges"] = [];
  const result = makeResult(o, { pledgeReads: 0, logRanges });
  const server = createServer((req, res) => {
    let body = "";
    req.on("data", (c) => (body += c));
    req.on("end", () => {
      const reply = (r: { id: number; method: string; params: unknown[] }) => {
        methods.push(r.method);
        try { return { jsonrpc: "2.0", id: r.id, result: result(r.method, r.params) }; }
        catch (e) { return { jsonrpc: "2.0", id: r.id, error: { code: -32000, message: (e as Error).message } }; }
      };
      const parsed = JSON.parse(body);
      res.setHeader("content-type", "application/json");
      res.end(JSON.stringify(Array.isArray(parsed) ? parsed.map(reply) : reply(parsed)));
    });
  });
  await new Promise<void>((r) => server.listen(0, "127.0.0.1", r));
  return { server, url: `http://127.0.0.1:${(server.address() as AddressInfo).port}`, methods, logRanges };
}

interface Run { out: string; dir: string }

/** Runs the keeper once, or as a loop for loopMs then SIGTERM. Returns stdout plus the log file, and the temp dir. */
function runKeeper(url: string, extra: Record<string, string>, opts: { dir?: string; loopMs?: number } = {}): Promise<Run> {
  const dir = opts.dir ?? mkdtempSync(join(tmpdir(), "kinline-keeper-p6-"));
  const env = { PATH: process.env.PATH ?? "", KEEPER_PRIVATE_KEY: TEST_KEY, KIN_VAULT_ADDRESS: VAULT, QIE_RPC_URL: url,
    KEEPER_LOG_FILE: join(dir, "k.log"), KEEPER_STATE_FILE: join(dir, "s.json"), KEEPER_LOCK_FILE: join(dir, ".lock"), ...extra };
  const args = opts.loopMs ? [join(HERE, "keeper.ts")] : [join(HERE, "keeper.ts"), "--once"];
  return new Promise((resolve, reject) => {
    const p = spawn(TSX, args, { env, cwd: HERE, detached: true }); // own process group so the loop case can be killed whole
    let out = "";
    p.stdout.on("data", (c) => (out += c));
    p.stderr.on("data", (c) => (out += c));
    p.on("error", reject);
    p.on("close", () => resolve({ out: out + (existsSync(join(dir, "k.log")) ? readFileSync(join(dir, "k.log"), "utf8") : ""), dir }));
    if (opts.loopMs) setTimeout(() => process.kill(-(p.pid as number), "SIGKILL"), opts.loopMs);
  });
}

const sends = (s: Stub) => s.methods.filter((m) => m === "eth_sendRawTransaction").length;
const count = (text: string, re: RegExp) => (text.match(re) ?? []).length;

test("B-15: a timed-out receipt does not cause a second send on the next tick", async () => {
  const stub = await startStub({ receiptNull: true });
  try {
    const { out } = await runKeeper(stub.url, { KEEPER_ARMED: "1", KEEPER_WATCH_ONLY: BORROWER, POLL_SECONDS: "5", KEEPER_RECEIPT_TIMEOUT_MS: "1500", KEEPER_BACKOFF_BASE_SEC: "1" }, { loopMs: 9_000 });
    assert.ok(count(out, /"event":"ACTING"/g) >= 1);
    assert.equal(sends(stub), 1, "exactly one send while the first transaction has no receipt");
    assert.match(out, /"event":"PENDING"/);
  } finally { stub.server.close(); }
});

test("B-16: getBalance rejecting still processes borrowers", async () => {
  const stub = await startStub({ balanceFails: true });
  try {
    const { out } = await runKeeper(stub.url, { KEEPER_WATCH_ONLY: BORROWER });
    assert.match(out, /"event":"GAS_CHECK_ERROR"/);
    assert.match(out, /"event":"DRY_RUN_OK","action":"rescue"/);
    assert.doesNotMatch(out, /"event":"TICK_ERROR"/);
  } finally { stub.server.close(); }
});

test("B-17: state with lastBlock '' rescans from DEPLOY_BLOCK and the repaired file is valid", async () => {
  const stub = await startStub();
  const dir = mkdtempSync(join(tmpdir(), "kinline-keeper-p6-"));
  writeFileSync(join(dir, "s.json"), JSON.stringify({ vault: VAULT, lastBlock: "", borrowers: [] }));
  try {
    const { out } = await runKeeper(stub.url, { DEPLOY_BLOCK: "3" }, { dir });
    assert.match(out, /"event":"STATE_INVALID"/);
    assert.doesNotMatch(out, /"event":"WATCHLIST_ERROR"/);
    assert.equal(stub.logRanges[0]?.fromBlock, "0x3");
    const saved = JSON.parse(readFileSync(join(dir, "s.json"), "utf8"));
    assert.equal(saved.lastBlock, "16");
    assert.ok(saved.lastOkRefreshAt > 0);
    assert.equal(existsSync(join(dir, "s.json.tmp")), false, "atomic write leaves no tmp file");
  } finally { stub.server.close(); }
});

test("B-17: state saved for a different vault rescans from DEPLOY_BLOCK", async () => {
  const stub = await startStub();
  const dir = mkdtempSync(join(tmpdir(), "kinline-keeper-p6-"));
  writeFileSync(join(dir, "s.json"), JSON.stringify({ vault: OTHER_VAULT, lastBlock: "15", borrowers: [], lastOkRefreshAt: Date.now() }));
  try {
    const { out } = await runKeeper(stub.url, { DEPLOY_BLOCK: "3" }, { dir });
    assert.match(out, /"event":"STATE_INVALID"/);
    assert.equal(stub.logRanges[0]?.fromBlock, "0x3");
    assert.equal(JSON.parse(readFileSync(join(dir, "s.json"), "utf8")).vault, VAULT);
  } finally { stub.server.close(); }
});

test("N-11: one NO_PLEDGE read does not drop the borrower from the watch list", async () => {
  const stub = await startStub({ firstPledgeEmpty: true });
  const dir = mkdtempSync(join(tmpdir(), "kinline-keeper-p6-"));
  writeFileSync(join(dir, "s.json"), JSON.stringify({ vault: VAULT, lastBlock: "16", borrowers: [BORROWER], lastOkRefreshAt: Date.now() }));
  try {
    const { out } = await runKeeper(stub.url, { DEPLOY_BLOCK: "3", POLL_SECONDS: "5" }, { dir, loopMs: 8_000 });
    assert.match(out, /"event":"IDLE"[^\n]*"NO_PLEDGE"/);
    assert.match(out, /"event":"DRY_RUN_OK","action":"rescue"/);
  } finally { stub.server.close(); }
});

test("N-12: a reused pid with another start time does not block startup, and the lock is released on exit", async () => {
  const stub = await startStub();
  try {
    const first = mkdtempSync(join(tmpdir(), "kinline-keeper-p6-"));
    writeFileSync(join(first, ".lock"), `${process.pid}:not-the-real-start-time`);
    const reused = await runKeeper(stub.url, { KEEPER_WATCH_ONLY: BORROWER }, { dir: first });
    assert.match(reused.out, /"event":"START"/, "stale pid with a different start time is taken over");
    const second = mkdtempSync(join(tmpdir(), "kinline-keeper-p6-"));
    const live = await runKeeper(stub.url, { KEEPER_WATCH_ONLY: BORROWER }, { dir: second });
    assert.match(live.out, /"event":"STOP"/);
    assert.equal(existsSync(join(second, ".lock")), false, "lock released on exit");
  } finally { stub.server.close(); }
});
