// File: scripts/keeper/decide.test.ts
import { test } from "node:test";
import assert from "node:assert/strict";
import { ALLOWED_ACTIONS, backoffSeconds, decide, isAllowedAction, isDue, parseWatchOnly, resolveMode, type Snapshot } from "./decide";

const base: Snapshot = { amount: 500_000n, active: true, expiry: 2_000n, debt: 60_000n, allowed: true, nowSec: 1_000n };

test("no pledge means nothing to do", () => {
  assert.equal(decide({ ...base, amount: 0n }).action, "none");
});

test("pending pledge with confirmed debt is activated", () => {
  assert.deepEqual(decide({ ...base, active: false }), { action: "activate", reason: "DEBT_CONFIRMED" });
});

test("pending pledge without debt waits, and an expired one is left to refund", () => {
  assert.equal(decide({ ...base, active: false, debt: 0n }).reason, "WAITING_FOR_BORROW");
  assert.equal(decide({ ...base, active: false, expiry: 1_000n }).reason, "PENDING_EXPIRED");
});

test("active pledge below the trigger is rescued, healthy or cooling down is left alone", () => {
  assert.equal(decide(base).action, "rescue");
  assert.equal(decide({ ...base, allowed: false }).action, "none");
});

test("active pledge with a repaid loan is released", () => {
  assert.equal(decide({ ...base, debt: 0n }).action, "release");
});

test("the keeper may only press activate, rescue and release", () => {
  assert.deepEqual([...ALLOWED_ACTIONS], ["activate", "rescue", "release"]);
  assert.equal(isAllowedAction("refund"), false);
  assert.equal(isAllowedAction("declinePending"), false);
  assert.equal(isAllowedAction("rescue"), true);
});

test("backoff doubles from 60s and caps at 3600s", () => {
  assert.equal(backoffSeconds(0), 0);
  assert.equal(backoffSeconds(1), 60);
  assert.equal(backoffSeconds(2), 120);
  assert.equal(backoffSeconds(3), 240);
  assert.equal(backoffSeconds(30), 3600);
});

test("a retry is due only after its scheduled time", () => {
  assert.equal(isDue(100, undefined), true);
  assert.equal(isDue(100, 160), false);
  assert.equal(isDue(160, 160), true);
});

test("the keeper is armed only by KEEPER_ARMED=1 and never with --dry-run", () => {
  assert.deepEqual(resolveMode([], {}), { armed: false, dryRun: true });
  assert.deepEqual(resolveMode([], { KEEPER_ARMED: "0" }), { armed: false, dryRun: true });
  assert.deepEqual(resolveMode([], { KEEPER_ARMED: "true" }), { armed: false, dryRun: true });
  assert.deepEqual(resolveMode(["--once"], { KEEPER_ARMED: "1" }), { armed: true, dryRun: false });
  assert.deepEqual(resolveMode(["--dry-run"], { KEEPER_ARMED: "1" }), { armed: false, dryRun: true });
});

test("KEEPER_WATCH_ONLY parses a clean lowercase list and rejects junk", () => {
  assert.equal(parseWatchOnly(undefined), null);
  assert.equal(parseWatchOnly(" "), null);
  const a = "0x00000000000000000000000000000000000000A1";
  assert.deepEqual(parseWatchOnly(`${a}, ${a.toLowerCase()}`), [a.toLowerCase()]);
  assert.throws(() => parseWatchOnly("0x123"));
});

test("allowlist is exactly activate, rescue, release: no borrow, pledge, refund or transfer", () => {
  assert.deepEqual([...ALLOWED_ACTIONS], ["activate", "rescue", "release"]);
  for (const bad of ["borrow", "pledgeQIE", "pledgeQUSDC", "refund", "transfer", ""]) assert.equal(isAllowedAction(bad), false, bad);
});

test("only the exact string 1 arms the keeper", () => {
  for (const v of [undefined, "", "0", "true", "yes", "01", " 1"]) assert.equal(resolveMode([], { KEEPER_ARMED: v }).armed, false, String(v));
  assert.equal(resolveMode([], { KEEPER_ARMED: "1" }).armed, true);
  assert.equal(resolveMode(["--dry-run"], { KEEPER_ARMED: "1" }).armed, false);
});
