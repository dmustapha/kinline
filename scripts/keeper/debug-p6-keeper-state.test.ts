// File: scripts/keeper/debug-p6-keeper-state.test.ts
// Phase 6 regression tests (B-17, N-11, N-12, B-15) for the pure helpers in decide.ts, plus the healthcheck script.
import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { NO_PLEDGE_DROP_AFTER, parseLock, parseState, pendingBlocksSend } from "./decide";

const HERE = dirname(fileURLToPath(import.meta.url));
const VAULT = "0x00000000000000000000000000000000000000f1";
const B1 = "0x00000000000000000000000000000000000000b1";

test("parseState accepts the exact shape for this vault, case-insensitively", () => {
  const s = parseState({ vault: VAULT.toUpperCase().replace("0X", "0x"), lastBlock: "12", borrowers: [B1], lastOkRefreshAt: 5 }, VAULT);
  assert.deepEqual(s, { vault: VAULT, lastBlock: "12", borrowers: [B1], lastOkRefreshAt: 5 });
});

test("parseState rejects empty or non-numeric lastBlock, a foreign vault, bad borrowers and non-objects", () => {
  const good = { vault: VAULT, lastBlock: "12", borrowers: [B1] };
  assert.equal(parseState({ ...good, lastBlock: "" }, VAULT), null);
  assert.equal(parseState({ ...good, lastBlock: "-1" }, VAULT), null);
  assert.equal(parseState({ ...good, vault: "0x00000000000000000000000000000000000000f2" }, VAULT), null);
  assert.equal(parseState({ ...good, borrowers: ["nope"] }, VAULT), null);
  assert.equal(parseState({ lastBlock: "12", borrowers: [] }, VAULT), null, "old files without a vault are rescanned");
  assert.equal(parseState(null, VAULT), null);
  assert.equal(parseState("x", VAULT), null);
});

test("parseLock reads pid and pid:startTime, and rejects garbage as pid 0", () => {
  assert.deepEqual(parseLock("123"), { pid: 123, start: "" });
  assert.deepEqual(parseLock("123:Sat Nov 29 10:00:00 2026\n"), { pid: 123, start: "Sat Nov 29 10:00:00 2026" });
  assert.equal(parseLock("abc").pid, 0);
  assert.equal(parseLock("").pid, 0);
});

test("a borrower needs two consecutive NO_PLEDGE reads to be dropped, and a pending send blocks until old", () => {
  assert.equal(NO_PLEDGE_DROP_AFTER, 2);
  assert.equal(pendingBlocksSend(false, 1_000), true);
  assert.equal(pendingBlocksSend(true, 1_000), false);
  assert.equal(pendingBlocksSend(false, 700_000), false);
});

function health(okAtMsAgo: number | null): { code: number; out: string } {
  const dir = mkdtempSync(join(tmpdir(), "kinline-health-p6-"));
  writeFileSync(join(dir, ".lock"), `${process.pid}:whatever`);
  const state: Record<string, unknown> = { vault: VAULT, lastBlock: "1", borrowers: [] };
  if (okAtMsAgo !== null) state.lastOkRefreshAt = Date.now() - okAtMsAgo;
  writeFileSync(join(dir, "s.json"), JSON.stringify(state));
  const r = spawnSync("bash", [join(HERE, "healthcheck.sh")], { env: { PATH: process.env.PATH ?? "", KEEPER_LOCK_FILE: join(dir, ".lock"), KEEPER_STATE_FILE: join(dir, "s.json"), MAX_AGE_MIN: "5" }, encoding: "utf8" });
  return { code: r.status ?? -1, out: r.stdout };
}

test("B-17: healthcheck is healthy with a fresh successful refresh", () => {
  assert.equal(health(1_000).code, 0);
});

test("B-17: healthcheck fails when the file is fresh but the last successful refresh is old or missing", () => {
  const stale = health(10 * 60_000);
  assert.equal(stale.code, 1);
  assert.match(stale.out, /no successful watch-list refresh/);
  assert.equal(health(null).code, 1);
});
