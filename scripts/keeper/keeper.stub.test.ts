// File: scripts/keeper/keeper.stub.test.ts
// Runs the real keeper process against a LOCAL stub JSON-RPC server (no mainnet, no key of value).
// Proves: unarmed keeper logs what it WOULD press and sends nothing; an armed keeper sends exactly one rescue.
import { test } from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { createServer, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import { mkdtempSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { decodeFunctionData, encodeFunctionResult, toHex } from "viem";
import { kinVaultAbi } from "../../shared/kinvault-abi";

const HERE = dirname(fileURLToPath(import.meta.url));
const TSX = join(HERE, "../../node_modules/.bin/tsx");
const VAULT = "0x00000000000000000000000000000000000000f1";
const BORROWER = "0x00000000000000000000000000000000000000b1";
const TEST_KEY = `0x${"11".repeat(32)}`; // throwaway key, holds nothing anywhere
const HASH = `0x${"ab".repeat(32)}`;

interface Stub { server: Server; url: string; methods: string[] }

function result(method: string, params: unknown[]): unknown {
  switch (method) {
    case "eth_chainId": return "0x7c6";
    case "eth_blockNumber": return "0x10";
    case "eth_getBalance": return toHex(10n ** 18n);
    case "eth_getBlockByNumber":
      return { number: "0x10", hash: HASH, parentHash: HASH, timestamp: toHex(1_000), transactions: [], gasLimit: "0x1", gasUsed: "0x0", nonce: "0x0000000000000000", difficulty: "0x0", totalDifficulty: "0x0", miner: VAULT, extraData: "0x", logsBloom: "0x", sha3Uncles: HASH, stateRoot: HASH, transactionsRoot: HASH, receiptsRoot: HASH, size: "0x1", uncles: [] };
    case "eth_call": return callResult((params[0] as { data: string }).data);
    case "eth_estimateGas": return "0x30000";
    case "eth_gasPrice": return "0x1";
    case "eth_getTransactionCount": return "0x0";
    case "eth_maxPriorityFeePerGas": return "0x1";
    case "eth_sendRawTransaction": return HASH;
    case "eth_getTransactionByHash":
      return { hash: HASH, blockHash: HASH, blockNumber: "0x11", transactionIndex: "0x0", from: VAULT, to: VAULT, value: "0x0", gas: "0x30000", gasPrice: "0x1", input: "0x", nonce: "0x0", type: "0x0", v: "0x1b", r: HASH, s: HASH };
    case "eth_getTransactionReceipt":
      return { transactionHash: HASH, blockHash: HASH, blockNumber: "0x11", transactionIndex: "0x0", from: VAULT, to: VAULT, status: "0x1", gasUsed: "0x5208", cumulativeGasUsed: "0x5208", effectiveGasPrice: "0x1", logs: [], logsBloom: "0x", type: "0x0", contractAddress: null };
    default: throw new Error(`stub: unhandled ${method}`);
  }
}

function callResult(data: string): string {
  const { functionName } = decodeFunctionData({ abi: kinVaultAbi, data: data as `0x${string}` });
  if (functionName === "pledges") return encodeFunctionResult({ abi: kinVaultAbi, functionName, result: [VAULT, 500_000n, 9_999, 0, true] });
  if (functionName === "previewRescue") return encodeFunctionResult({ abi: kinVaultAbi, functionName, result: [900_000_000_000_000_000n, 60_000n, 30_000n, 1n, true] });
  return "0x";
}

async function startStub(): Promise<Stub> {
  const methods: string[] = [];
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
  return { server, url: `http://127.0.0.1:${(server.address() as AddressInfo).port}`, methods };
}

function runKeeper(url: string, extra: Record<string, string>): Promise<string> {
  const dir = mkdtempSync(join(tmpdir(), "kinline-keeper-"));
  const env = { PATH: process.env.PATH ?? "", KEEPER_PRIVATE_KEY: TEST_KEY, KIN_VAULT_ADDRESS: VAULT, QIE_RPC_URL: url, KEEPER_WATCH_ONLY: BORROWER,
    KEEPER_LOG_FILE: join(dir, "k.log"), KEEPER_STATE_FILE: join(dir, "s.json"), KEEPER_LOCK_FILE: join(dir, ".lock"), ...extra };
  return new Promise((resolve, reject) => {
    const p = spawn(TSX, [join(HERE, "keeper.ts"), "--once"], { env, cwd: HERE });
    let out = "";
    p.stdout.on("data", (c) => (out += c));
    p.stderr.on("data", (c) => (out += c));
    p.on("error", reject);
    p.on("close", () => resolve(out + readFileSync(join(dir, "k.log"), "utf8")));
  });
}

test("unarmed keeper reports what it would press and sends nothing", async () => {
  const stub = await startStub();
  try {
    const out = await runKeeper(stub.url, {});
    assert.match(out, /"event":"START"[^\n]*"armed":false/);
    assert.match(out, /"event":"ACTING","action":"rescue"/);
    assert.match(out, /"event":"DRY_RUN_OK","action":"rescue"/);
    assert.doesNotMatch(out, /"event":"SENT"/);
    assert.equal(stub.methods.filter((m) => m === "eth_sendRawTransaction" || m === "eth_sendTransaction").length, 0);
    assert.doesNotMatch(out, new RegExp(TEST_KEY.slice(2)));
  } finally { stub.server.close(); }
});

test("KEEPER_ARMED=0 and a stray KEEPER_ARMED=yes are also read-only", async () => {
  for (const v of ["0", "yes"]) {
    const stub = await startStub();
    try {
      await runKeeper(stub.url, { KEEPER_ARMED: v });
      assert.equal(stub.methods.filter((m) => m.startsWith("eth_send")).length, 0, `armed=${v}`);
    } finally { stub.server.close(); }
  }
});

test("armed keeper presses exactly one rescue against the stub", async () => {
  const stub = await startStub();
  try {
    const out = await runKeeper(stub.url, { KEEPER_ARMED: "1" });
    assert.match(out, /"event":"SENT","action":"rescue"/);
    assert.equal(stub.methods.filter((m) => m === "eth_sendRawTransaction").length, 1);
  } finally { stub.server.close(); }
});
