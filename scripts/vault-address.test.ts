// File: scripts/vault-address.test.ts
import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { resolveVaultAddress } from "./vault-address";

const FROM_ENV = "0x1111111111111111111111111111111111111111";
const FROM_FILE = "0x2222222222222222222222222222222222222222";

function deployment(body: string): string {
  const file = join(mkdtempSync(join(tmpdir(), "kin-vault-")), "mainnet.json");
  writeFileSync(file, body);
  return file;
}

test("an explicit env address wins over the deployment file", () => {
  assert.equal(resolveVaultAddress(FROM_ENV, deployment(JSON.stringify({ kinVault: FROM_FILE }))), FROM_ENV);
});

test("with no env value the committed deployment file supplies the vault (the regression: it used to be null)", () => {
  assert.equal(resolveVaultAddress(undefined, deployment(JSON.stringify({ kinVault: FROM_FILE }))), FROM_FILE);
});

test("a malformed env value falls back to the file instead of being trusted", () => {
  assert.equal(resolveVaultAddress("not-an-address", deployment(JSON.stringify({ kinVault: FROM_FILE }))), FROM_FILE);
});

test("a missing, unreadable or malformed file gives null, never a guess", () => {
  assert.equal(resolveVaultAddress(undefined, join(tmpdir(), "does-not-exist-kin.json")), null);
  assert.equal(resolveVaultAddress(undefined, deployment("{not json")), null);
  assert.equal(resolveVaultAddress(undefined, deployment(JSON.stringify({ kinVault: "0xnope" }))), null);
});

test("the committed mainnet deployment resolves to the address verify-claims will check", () => {
  const real = resolveVaultAddress(undefined, join(import.meta.dirname, "..", "deployments", "mainnet.json"));
  assert.equal(real?.toLowerCase(), "0xedf560be4cd840f4cf1b31f980567e9ee9d67873");
});
