// File: scripts/debug-p6-seed-demo.test.ts
// Phase 6 regression tests (B-18) for seed-demo planning and guards. No network: the RPC URL points at a closed local port.
import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { parseUnits } from "viem";
import { plan, underlyingOf, validateSeedParams } from "./seed-demo";

const HERE = dirname(fileURLToPath(import.meta.url));
const TSX = join(HERE, "../node_modules/.bin/tsx");
const base = { debt: 0n, supplied: false, entered: false, wqieBalance: 0n, allowance: 0n };
const ids = (s: { id: string }[]) => s.map((x) => x.id);

test("a fresh wallet plans wrap, approve, mint, enter, borrow", () => {
  assert.deepEqual(ids(plan("3", 100n, base)), ["wrap", "approve", "mint", "enter", "borrow"]);
});

test("existing WQIE balance skips wrap", () => {
  assert.deepEqual(ids(plan("3", 100n, { ...base, wqieBalance: parseUnits("3", 18) })), ["approve", "mint", "enter", "borrow"]);
});

test("a partial WQIE balance wraps only the shortfall", () => {
  const steps = plan("3", 100n, { ...base, wqieBalance: parseUnits("1", 18) });
  assert.equal(steps[0]?.id, "wrap");
  assert.equal(steps[0]?.value, parseUnits("2", 18));
});

test("existing allowance skips approve, and a supplied position skips all three", () => {
  const ok = parseUnits("3", 18);
  assert.deepEqual(ids(plan("3", 100n, { ...base, wqieBalance: ok, allowance: ok })), ["mint", "enter", "borrow"]);
  assert.deepEqual(ids(plan("3", 100n, { ...base, supplied: true, entered: true })), ["borrow"]);
});

test("validateSeedParams refuses typos and accepts the band edges", () => {
  assert.throws(() => validateSeedParams("3", 1.0), /SEED_TARGET_HF/);
  assert.throws(() => validateSeedParams("3", 1.25), /SEED_TARGET_HF/);
  assert.throws(() => validateSeedParams("3", Number.NaN), /SEED_TARGET_HF/);
  assert.throws(() => validateSeedParams("0", 1.18), /SEED_QIE/);
  assert.throws(() => validateSeedParams("-1", 1.18), /SEED_QIE/);
  assert.throws(() => validateSeedParams("500", 1.18), /SEED_QIE/);
  assert.throws(() => validateSeedParams("abc", 1.18), /SEED_QIE/);
  assert.doesNotThrow(() => validateSeedParams("3", 1.1));
  assert.doesNotThrow(() => validateSeedParams("5", 1.24));
});

function runSeed(args: string[], env: Record<string, string>): { code: number; err: string } {
  const r = spawnSync(TSX, [join(HERE, "seed-demo.ts"), ...args], {
    env: { PATH: process.env.PATH ?? "", QIE_RPC_URL: "http://127.0.0.1:1", ...env }, encoding: "utf8" });
  return { code: r.status ?? -1, err: r.stderr };
}

test("main throws on SEED_TARGET_HF=1.0 before any network read or send, even with every execute gate satisfied", () => {
  const key = `0x${"11".repeat(32)}`; // throwaway key
  const r = runSeed(["--execute"], { TEAM_A_PRIVATE_KEY: key, KIN_SPEND_CONFIRMED: "yes", SEED_TARGET_HF: "1.0" });
  assert.equal(r.code, 1);
  assert.match(r.err, /SEED_TARGET_HF must be between/);
});

test("execute refuses without KIN_SPEND_CONFIRMED=yes, and without a key, before any network read", () => {
  const key = `0x${"11".repeat(32)}`; // throwaway key
  const noConfirm = runSeed(["--execute"], { TEAM_A_PRIVATE_KEY: key });
  assert.equal(noConfirm.code, 1);
  assert.match(noConfirm.err, /refusing to send: set KIN_SPEND_CONFIRMED=yes/);
  const noKey = runSeed(["--execute"], { SEED_ADDRESS: "0x00000000000000000000000000000000000000b1", KIN_SPEND_CONFIRMED: "yes" });
  assert.match(noKey.err, /execute needs TEAM_A_PRIVATE_KEY/);
});

test("dust shares left over from a redeemed position do not count as supplied collateral", () => {
  // The real near-line wallet after the recorded demo: 15784890045 shares at exchangeRateStored 20000799372694633
  // is 3.2e-10 WQIE, so a 3 QIE run must still wrap, approve and mint (regression for the rejected borrow
  // 0x631eb04282b45804f2515f43956177540c6d81493d81d987f0808b1f3a8a9c38, QIELend Failure(3, 14, 4)).
  const dust = underlyingOf(15784890045n, 20000799372694633n);
  assert.ok(dust < parseUnits("1", 12), `expected dust, got ${dust}`);
  assert.ok(dust < parseUnits("3", 18));
  // a genuinely supplied 3 WQIE position (qWQIE carries 18 decimals here) measures at or above what the run asked for
  assert.ok(underlyingOf(parseUnits("150", 18), 20000799372694633n) >= parseUnits("3", 18));
});
