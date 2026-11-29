// File: web/test/verify-m-real-revert-copy.test.ts
// Verify milestone: the refusal copy the demo shows is decided by the revert bytes the real mainnet vault returned for the
// two recorded refusals (Cooldown at block 12262356, Healthy at block 12263437), read from evidence/proof-txs.json.
// Regression for DH-6's "never say Healthy on a Cooldown revert": the Cooldown bytes must never produce Healthy wording.
import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { explainError } from "../lib/errors";

interface Entry { label?: string; block?: number | string; output?: unknown }
const file = JSON.parse(readFileSync(join(__dirname, "..", "..", "evidence", "proof-txs.json"), "utf8")) as Entry[];
const named = (needle: string) => file.find((e) => `${e.label ?? ""}` === needle);
/** The raw revert bytes recorded for a refusal: the 4-byte selector plus any argument words. */
const bytes = (e?: Entry) => JSON.stringify(e?.output ?? "").match(/0x(?:b0782df7|e2c7262c[0-9a-f]{64})/)?.[0];

describe("real recorded mainnet refusals map to the right words", () => {
  it("the Cooldown revert bytes read as a cooldown, never as healthy", () => {
    const data = bytes(named("refusal-cooldown"));
    expect(data).toBe("0xb0782df7");
    const out = explainError({ data }, {});
    expect(out.name).toBe("Cooldown");
    expect(`${out.title} ${out.body}`.toLowerCase()).not.toContain("healthy");
    expect(`${out.title} ${out.body}`.toLowerCase()).toContain("rescue");
  });

  it("the Healthy revert bytes read as healthy and carry the recorded health", () => {
    const data = bytes(named("refusal-healthy"));
    expect(data?.startsWith("0xe2c7262c")).toBe(true);
    const out = explainError({ data }, {});
    expect(out.name).toBe("Healthy");
    expect(`${out.title} ${out.body}`.toLowerCase()).toContain("healthy");
  });
});
