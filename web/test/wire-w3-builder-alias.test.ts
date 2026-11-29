// File: web/test/wire-w3-builder-alias.test.ts
// Wire W-3 (DH-4): for an account that has not entered the market, the live builder names the collateral step
// `enableCollateral`; the app calls it `enter`. Before the alias every new user's plan was rejected and silently
// replaced by the viem steps. The alias renames only: a tampered enableCollateral call is still rejected.
import { describe, expect, it } from "vitest";
import { fallbackSteps, verifyBuilderSteps } from "../lib/engine/steps";

const ours = fallbackSteps("2", "0.1");
const asBuilder = (renamed: boolean) => ours.map((s) => ({ id: renamed && s.id === "enter" ? "enableCollateral" : s.id, to: s.to, data: s.data as string, value: s.value }));

describe("builder id alias (W-3)", () => {
  it("accepts the live builder's enableCollateral when it is byte for byte our enter", () => {
    const out = verifyBuilderSteps(asBuilder(true), ours);
    expect(out?.map((s) => s.id)).toEqual(["wrap", "approve", "supply", "enter", "borrow"]);
  });
  it("still rejects an enableCollateral whose calldata differs", () => {
    const steps = asBuilder(true).map((s) => (s.id === "enableCollateral" ? { ...s, data: s.data.slice(0, -2) + "ff" } : s));
    expect(verifyBuilderSteps(steps, ours)).toBeNull();
  });
  it("rejects enableCollateral and enter together (a repeat through the alias)", () => {
    expect(verifyBuilderSteps([...asBuilder(true), ...asBuilder(false).filter((s) => s.id === "enter")], ours)).toBeNull();
  });
});
