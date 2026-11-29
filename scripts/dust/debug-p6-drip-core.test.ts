// File: scripts/dust/debug-p6-drip-core.test.ts
// Debug phase 6 (B-8): a mixed-case address must carry a correct EIP-55 checksum; all-lower and all-upper stay accepted.
import { test } from "node:test";
import assert from "node:assert/strict";
import { getAddress } from "viem";
import { decideDrip, DEFAULT_DRIP_CONFIG, EMPTY_DRIP_STATE, normalizeAddress } from "./drip-core";

const lower = "0x52908400098527886e0f7030069857d2e4169ee7";
const checksummed = getAddress(lower);

function flipOneLetterCase(address: string): string {
  const i = [...address].findIndex((c, idx) => idx > 1 && /[a-fA-F]/.test(c));
  const c = address.charAt(i);
  const flipped = c === c.toLowerCase() ? c.toUpperCase() : c.toLowerCase();
  return address.slice(0, i) + flipped + address.slice(i + 1);
}

test("rejects a mixed-case address with a wrong checksum", () => {
  const typo = flipOneLetterCase(checksummed);
  assert.notEqual(typo, checksummed);
  assert.equal(normalizeAddress(typo), null);
  const d = decideDrip({ address: typo, recipientBalanceWei: 0n, recipientIsContract: false, teamAddresses: [], state: EMPTY_DRIP_STATE, config: DEFAULT_DRIP_CONFIG });
  assert.deepEqual(d, { ok: false, reason: "INVALID_ADDRESS" });
});

test("accepts a correct checksum, all-lower and all-upper input", () => {
  assert.equal(normalizeAddress(checksummed), lower);
  assert.equal(normalizeAddress(lower), lower);
  assert.equal(normalizeAddress(`0x${lower.slice(2).toUpperCase()}`), lower);
});
