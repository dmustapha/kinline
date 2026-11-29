// File: scripts/dust/drip-core.test.ts
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  applyDrip,
  decideDrip,
  DEFAULT_DRIP_CONFIG,
  DRIP_PER_ADDRESS_WEI,
  EMPTY_DRIP_STATE,
  remainingBudgetWei,
  type DripRequest,
} from "./drip-core";

const judge = "0x1111111111111111111111111111111111111111";
const team = "0x2222222222222222222222222222222222222222";

function req(over: Partial<DripRequest> = {}): DripRequest {
  return {
    address: judge,
    recipientBalanceWei: 0n,
    recipientIsContract: false,
    teamAddresses: [team],
    state: EMPTY_DRIP_STATE,
    config: DEFAULT_DRIP_CONFIG,
    ...over,
  };
}

test("a fresh visitor gets exactly 0.03 QIE", () => {
  assert.deepEqual(decideDrip(req()), { ok: true, amountWei: DRIP_PER_ADDRESS_WEI });
  assert.equal(DRIP_PER_ADDRESS_WEI, 30_000_000_000_000_000n);
});

test("invalid, zero, team and contract addresses are refused", () => {
  assert.deepEqual(decideDrip(req({ address: "0x123" })), { ok: false, reason: "INVALID_ADDRESS" });
  assert.deepEqual(decideDrip(req({ address: `0x${"0".repeat(40)}` })), { ok: false, reason: "INVALID_ADDRESS" });
  assert.deepEqual(decideDrip(req({ address: team.toUpperCase().replace("0X", "0x") })), { ok: false, reason: "TEAM_ADDRESS" });
  assert.deepEqual(decideDrip(req({ recipientIsContract: true })), { ok: false, reason: "IS_CONTRACT" });
});

test("a visitor who already has gas gets nothing", () => {
  assert.deepEqual(decideDrip(req({ recipientBalanceWei: DRIP_PER_ADDRESS_WEI })), { ok: false, reason: "ALREADY_HAS_GAS" });
});

test("the per-address cap holds across case differences", () => {
  const after = applyDrip(EMPTY_DRIP_STATE, judge.toUpperCase().replace("0X", "0x"), DRIP_PER_ADDRESS_WEI);
  assert.deepEqual(decideDrip(req({ state: after })), { ok: false, reason: "ALREADY_DRIPPED" });
});

test("the total cap stops the drip after ten addresses and applyDrip never mutates", () => {
  let state = EMPTY_DRIP_STATE;
  for (let i = 1; i <= 10; i++) {
    const addr = `0x${i.toString(16).padStart(40, "a")}`;
    const d = decideDrip(req({ address: addr, state }));
    assert.equal(d.ok, true);
    const next = applyDrip(state, addr, DRIP_PER_ADDRESS_WEI);
    assert.notEqual(next, state);
    state = next;
  }
  assert.equal(state.totalWei, 300_000_000_000_000_000n);
  assert.equal(remainingBudgetWei(state, DEFAULT_DRIP_CONFIG), 0n);
  assert.deepEqual(decideDrip(req({ address: `0x${"b".repeat(40)}`, state })), { ok: false, reason: "TOTAL_CAP_REACHED" });
  assert.equal(EMPTY_DRIP_STATE.totalWei, 0n);
});

test("a disabled drip refuses everyone", () => {
  assert.deepEqual(decideDrip(req({ config: { ...DEFAULT_DRIP_CONFIG, enabled: false } })), { ok: false, reason: "DISABLED" });
});
