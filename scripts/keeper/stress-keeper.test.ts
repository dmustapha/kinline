// File: scripts/keeper/stress-keeper.test.ts
// hackathon-stress keeper abuse suite (DH-10 keeper leg). Runs the REAL keeper process against a LOCAL stub JSON-RPC
// server: never mainnet (a non-official QIE_RPC_URL never fails over), never a real key (a throwaway that holds nothing).
// Classes: state-file corruption and a saved height above the head, a short reorg, stuck nonce, lock races and a lost
// lock, RPC garbage, simulate-before-send, and the arming rule (only the exact string "1" can ever send).
import { test } from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { createServer, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import { existsSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { decodeFunctionData, encodeAbiParameters, encodeEventTopics, encodeFunctionResult, toHex } from "viem";
import { kinVaultAbi } from "../../shared/kinvault-abi";
import { resolveMode } from "./decide";

const HERE = dirname(fileURLToPath(import.meta.url));
const TSX = join(HERE, "../../node_modules/.bin/tsx");
const VAULT = "0x00000000000000000000000000000000000000f1";
const BORROWER = "0x00000000000000000000000000000000000000b1";
const TEST_KEY = `0x${"22".repeat(32)}`; // throwaway key, holds nothing anywhere
const HASH = `0x${"ab".repeat(32)}`;
const HEAD = 16;

interface Opts { pledgeAt?: number; pendingNonce?: number; callGarbage?: boolean; callReverts?: boolean; blockGarbage?: boolean; logsGarbage?: boolean }
interface Stub { server: Server; url: string; methods: string[] }

function pledgedLog(block: number) {
  const topics = encodeEventTopics({ abi: kinVaultAbi, eventName: "Pledged", args: { borrower: BORROWER, backer: VAULT } });
  return { address: VAULT, topics, data: encodeAbiParameters([{ type: "uint256" }, { type: "uint256" }], [500_000n, 0n]), blockNumber: toHex(block), transactionHash: HASH, transactionIndex: "0x0", blockHash: HASH, logIndex: "0x0", removed: false };
}

function result(o: Opts, method: string, params: unknown[]): unknown {
  switch (method) {
    case "eth_chainId": return "0x7c6";
    case "eth_blockNumber": return o.blockGarbage ? "not-a-number" : toHex(HEAD);
    case "eth_getBalance": return toHex(10n ** 18n);
    case "eth_getLogs": {
      if (o.logsGarbage) return { oops: true };
      const { fromBlock, toBlock } = params[0] as { fromBlock: string; toBlock: string };
      const at = o.pledgeAt;
      return at !== undefined && Number(fromBlock) <= at && at <= Number(toBlock) ? [pledgedLog(at)] : [];
    }
    case "eth_getBlockByNumber":
      return { number: toHex(HEAD), hash: HASH, parentHash: HASH, timestamp: toHex(1_000), transactions: [], gasLimit: "0x1", gasUsed: "0x0", nonce: "0x0000000000000000", difficulty: "0x0", totalDifficulty: "0x0", miner: VAULT, extraData: "0x", logsBloom: "0x", sha3Uncles: HASH, stateRoot: HASH, transactionsRoot: HASH, receiptsRoot: HASH, size: "0x1", uncles: [] };
    case "eth_call": return callResult((params[0] as { data: string }).data, o);
    case "eth_estimateGas": return "0x30000";
    case "eth_gasPrice": return "0x1";
    case "eth_getTransactionCount": return toHex(params[1] === "pending" ? (o.pendingNonce ?? 0) : 0);
    case "eth_maxPriorityFeePerGas": return "0x1";
    case "eth_sendRawTransaction": return HASH;
    case "eth_getTransactionReceipt":
      return { transactionHash: HASH, blockHash: HASH, blockNumber: "0x11", transactionIndex: "0x0", from: VAULT, to: VAULT, status: "0x1", gasUsed: "0x5208", cumulativeGasUsed: "0x5208", effectiveGasPrice: "0x1", logs: [], logsBloom: "0x", type: "0x0", contractAddress: null };
    default: throw new Error(`stub: unhandled ${method}`);
  }
}

function callResult(data: string, o: Opts): string {
  if (o.callGarbage) return "0xdeadbeef";
  const { functionName } = decodeFunctionData({ abi: kinVaultAbi, data: data as `0x${string}` });
  if (functionName === "pledges") return encodeFunctionResult({ abi: kinVaultAbi, functionName, result: [VAULT, 500_000n, 9_999, 0, true] });
  if (functionName === "previewRescue") return encodeFunctionResult({ abi: kinVaultAbi, functionName, result: [900_000_000_000_000_000n, 60_000n, 30_000n, 1n, true] });
  if (functionName === "rescue" && o.callReverts) throw Object.assign(new Error("execution reverted"), { data: "0x80cb55e2" });
  return "0x";
}

async function startStub(o: Opts = {}): Promise<Stub> {
  const methods: string[] = [];
  const server = createServer((req, res) => {
    let body = "";
    req.on("data", (c) => (body += c));
    req.on("end", () => {
      const reply = (r: { id: number; method: string; params: unknown[] }) => {
        methods.push(r.method);
        try { return { jsonrpc: "2.0", id: r.id, result: result(o, r.method, r.params) }; }
        catch (e) { return { jsonrpc: "2.0", id: r.id, error: { code: 3, message: (e as Error).message, data: (e as { data?: string }).data } }; }
      };
      const parsed = JSON.parse(body);
      res.setHeader("content-type", "application/json");
      res.end(JSON.stringify(Array.isArray(parsed) ? parsed.map(reply) : reply(parsed)));
    });
  });
  await new Promise<void>((r) => server.listen(0, "127.0.0.1", r));
  return { server, url: `http://127.0.0.1:${(server.address() as AddressInfo).port}`, methods };
}

interface Run { out: string; dir: string; code: number | null }

function runKeeper(url: string, extra: Record<string, string>, opts: { dir?: string; loopMs?: number; during?: (dir: string) => void; duringAtMs?: number } = {}): Promise<Run> {
  const dir = opts.dir ?? mkdtempSync(join(tmpdir(), "kinline-keeper-stress-"));
  const env = { PATH: process.env.PATH ?? "", KEEPER_PRIVATE_KEY: TEST_KEY, KIN_VAULT_ADDRESS: VAULT, QIE_RPC_URL: url, DEPLOY_BLOCK: "3",
    KEEPER_LOG_FILE: join(dir, "k.log"), KEEPER_STATE_FILE: join(dir, "s.json"), KEEPER_LOCK_FILE: join(dir, ".lock"), ...extra };
  const args = opts.loopMs ? [join(HERE, "keeper.ts")] : [join(HERE, "keeper.ts"), "--once"];
  return new Promise((resolve, reject) => {
    const p = spawn(TSX, args, { env, cwd: HERE, detached: true });
    let out = "";
    p.stdout.on("data", (c) => (out += c));
    p.stderr.on("data", (c) => (out += c));
    p.on("error", reject);
    const timers: NodeJS.Timeout[] = [];
    p.on("close", (code) => {
      timers.forEach(clearTimeout);
      resolve({ out: out + (existsSync(join(dir, "k.log")) ? readFileSync(join(dir, "k.log"), "utf8") : ""), dir, code });
    });
    if (opts.during) timers.push(setTimeout(() => opts.during?.(dir), opts.duringAtMs ?? 3_000));
    if (opts.loopMs) timers.push(setTimeout(() => { try { process.kill(-(p.pid as number), "SIGKILL"); } catch { /* already gone */ } }, opts.loopMs));
  });
}

const sends = (s: Stub) => s.methods.filter((m) => m === "eth_sendRawTransaction").length;

test("ST-KEEP-1a: a saved height above the chain head rescans instead of going blind forever", async () => {
  const stub = await startStub({ pledgeAt: 12 });
  const dir = mkdtempSync(join(tmpdir(), "kinline-keeper-stress-"));
  writeFileSync(join(dir, "s.json"), JSON.stringify({ vault: VAULT, lastBlock: "999999", borrowers: [], lastOkRefreshAt: Date.now() }));
  try {
    const { out } = await runKeeper(stub.url, {}, { dir });
    assert.match(out, /"event":"STATE_AHEAD_OF_CHAIN"/);
    assert.match(out, /"event":"DRY_RUN_OK","action":"rescue","borrower":"0x0{38}b1"/, "the pledge in block 12 is found");
    assert.equal(JSON.parse(readFileSync(join(dir, "s.json"), "utf8")).lastBlock, String(HEAD));
  } finally { stub.server.close(); }
});

test("ST-KEEP-1b: a Pledged log re-included at or below the saved height after a short reorg is still found", async () => {
  const stub = await startStub({ pledgeAt: 15 });
  const dir = mkdtempSync(join(tmpdir(), "kinline-keeper-stress-"));
  writeFileSync(join(dir, "s.json"), JSON.stringify({ vault: VAULT, lastBlock: String(HEAD), borrowers: [], lastOkRefreshAt: Date.now() }));
  try {
    const { out } = await runKeeper(stub.url, {}, { dir });
    assert.match(out, /"event":"DRY_RUN_OK","action":"rescue"/, "the re-included pledge is watched");
  } finally { stub.server.close(); }
});

test("ST-KEEP-2: an armed keeper with a stuck pending transaction does not stack a second press", async () => {
  const stub = await startStub({ pendingNonce: 1 });
  try {
    const { out } = await runKeeper(stub.url, { KEEPER_ARMED: "1", KEEPER_WATCH_ONLY: BORROWER });
    assert.equal(sends(stub), 0, "no transaction while one is pending");
    assert.match(out, /"event":"FAILED"[^\n]*NONCE_BUSY/);
  } finally { stub.server.close(); }
});

test("ST-KEEP-3a: a keeper whose lock file is taken over mid-run stops before its next tick", async () => {
  const stub = await startStub();
  try {
    const run = await runKeeper(stub.url, { KEEPER_WATCH_ONLY: BORROWER, POLL_SECONDS: "5" }, {
      loopMs: 14_000, duringAtMs: 2_500, during: (d) => writeFileSync(join(d, ".lock"), "1:another keeper"),
    });
    assert.match(run.out, /"event":"LOCK_LOST"/);
    assert.match(run.out, /"event":"STOP"/, "it exits on its own, before the 14 s kill");
    assert.equal(readFileSync(join(run.dir, ".lock"), "utf8"), "1:another keeper", "it never deletes the other keeper's lock");
  } finally { stub.server.close(); }
});

test("ST-KEEP-3b: two keepers racing over one stale lock: at most one runs", async () => {
  const stub = await startStub();
  try {
    for (let round = 0; round < 4; round++) {
      const dir = mkdtempSync(join(tmpdir(), "kinline-keeper-stress-"));
      writeFileSync(join(dir, ".lock"), "999999:dead"); // a pid that is not alive
      const env = { KEEPER_WATCH_ONLY: BORROWER, POLL_SECONDS: "5", KEEPER_LOG_FILE: "" };
      const [a, b] = await Promise.all([
        runKeeper(stub.url, { ...env, KEEPER_LOG_FILE: join(dir, "a.log") }, { dir, loopMs: 7_000 }),
        runKeeper(stub.url, { ...env, KEEPER_LOG_FILE: join(dir, "b.log") }, { dir, loopMs: 7_000 }),
      ]);
      const ranA = /"event":"START"/.test(a.out) && !/"event":"LOCK_LOST"/.test(a.out);
      const ranB = /"event":"START"/.test(b.out) && !/"event":"LOCK_LOST"/.test(b.out);
      assert.ok(!(ranA && ranB), `round ${round}: both keepers ran on one lock`);
      assert.ok(ranA || ranB, `round ${round}: neither keeper ran`);
    }
  } finally { stub.server.close(); }
});

test("ST-KEEP-4: arming is the exact string 1 and nothing else (500 fuzzed values plus the classic near-misses)", async () => {
  const near = ["", "0", "true", "TRUE", "yes", "on", "01", "1 ", " 1", "1\n", "１", "1.0", "+1", "١", "armed", "null", "undefined"];
  let rnd = 42;
  const next = () => (rnd = (rnd * 1103515245 + 12345) & 0x7fffffff);
  for (let i = 0; i < 500; i++) near.push(Array.from({ length: next() % 4 }, () => String.fromCharCode(32 + (next() % 95))).join(""));
  for (const value of near) {
    if (value === "1") continue;
    assert.equal(resolveMode([], { KEEPER_ARMED: value }).armed, false, JSON.stringify(value));
  }
  assert.equal(resolveMode(["--dry-run"], { KEEPER_ARMED: "1" }).armed, false, "--dry-run always wins");
  assert.equal(resolveMode([], { KEEPER_ARMED: "1" }).armed, true);
  const stub = await startStub();
  try {
    for (const value of ["true", "1 "]) await runKeeper(stub.url, { KEEPER_ARMED: value, KEEPER_WATCH_ONLY: BORROWER });
    assert.equal(sends(stub), 0, "a near-miss arming value never sends from the real process");
  } finally { stub.server.close(); }
});

test("ST-KEEP-5: RPC garbage never crashes the keeper and never sends", async () => {
  for (const o of [{ callGarbage: true }, { blockGarbage: true }, { logsGarbage: true }] as Opts[]) {
    const stub = await startStub(o);
    try {
      const { out, code } = await runKeeper(stub.url, o.callGarbage ? { KEEPER_ARMED: "1", KEEPER_WATCH_ONLY: BORROWER } : {});
      assert.equal(sends(stub), 0, JSON.stringify(o));
      assert.match(out, /"event":"STOP"/, `clean exit for ${JSON.stringify(o)}`);
      assert.equal(code, 0);
      assert.match(out, o.callGarbage ? /"event":"ERROR"/ : /"event":"WATCHLIST_ERROR"/);
    } finally { stub.server.close(); }
  }
});

test("ST-KEEP-6: simulate-before-send: an armed keeper whose eth_call reverts sends nothing", async () => {
  const stub = await startStub({ callReverts: true });
  try {
    const { out } = await runKeeper(stub.url, { KEEPER_ARMED: "1", KEEPER_WATCH_ONLY: BORROWER });
    assert.equal(sends(stub), 0);
    assert.match(out, /"event":"FAILED"/);
  } finally { stub.server.close(); }
});

test("ST-KEEP-7: corrupted state files rescan from the deploy block and never crash", async () => {
  const stub = await startStub({ pledgeAt: 5 });
  const bad = ["\u0000ÿ\u0001garbage", "null", "[]", "{}", JSON.stringify({ vault: VAULT, lastBlock: "-1", borrowers: [] }),
    JSON.stringify({ vault: VAULT, lastBlock: "1e9", borrowers: [] }), JSON.stringify({ vault: VAULT, lastBlock: "4", borrowers: ["0xNOTANADDRESS"] }),
    JSON.stringify({ vault: VAULT, lastBlock: "4", borrowers: "0xb1" })];
  try {
    for (const text of bad) {
      const dir = mkdtempSync(join(tmpdir(), "kinline-keeper-stress-"));
      writeFileSync(join(dir, "s.json"), text);
      const { out, code } = await runKeeper(stub.url, {}, { dir });
      assert.match(out, /"event":"STATE_(INVALID|UNREADABLE)"/, text);
      assert.match(out, /"event":"DRY_RUN_OK","action":"rescue"/, `the pledge is still found after ${text}`);
      assert.equal(code, 0);
    }
  } finally { stub.server.close(); }
});
