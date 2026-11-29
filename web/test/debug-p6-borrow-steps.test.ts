// File: web/test/debug-p6-borrow-steps.test.ts
// Phase 6 regression (B-3): a builder step must be byte for byte the call we build ourselves, or the viem steps are used.
import { encodeFunctionData, erc20Abi, maxUint256, type Address } from "viem";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { BuilderPlan, BuilderStep } from "@adapters/qie/qielend-api";
import { OFFICIAL } from "@adapters/qie/chain";

const api = vi.hoisted(() => ({ fetchSupplyAndBorrow: vi.fn<() => Promise<BuilderPlan>>() }));
vi.mock("@adapters/qie/qielend-api", () => api);

const { fallbackSteps, planBorrowSteps } = await import("../lib/engine/steps");

const USER: Address = "0x8CdA928514D6F03A2F3B6d0c592bd45C92218300";
const ATTACKER: Address = "0x0000000000000000000000000000000000000bad";

function honestSteps(): BuilderStep[] {
  return fallbackSteps("2", "0.1").map((s, i) => ({ index: i + 1, id: s.id, description: "builder text", to: s.to, data: s.data, value: s.value, simulationStatus: "ok" }));
}

function withStep(id: string, patch: Partial<BuilderStep>): BuilderStep[] {
  return honestSteps().map((s) => (s.id === id ? { ...s, ...patch } : s));
}

async function sourceFor(steps: BuilderStep[]): Promise<string> {
  api.fetchSupplyAndBorrow.mockResolvedValue({ ready: true, blockers: [], steps });
  return (await planBorrowSteps(USER, "2", "0.1")).source;
}

beforeEach(() => {
  api.fetchSupplyAndBorrow.mockReset();
});

describe("planBorrowSteps verifies builder calldata (B-3)", () => {
  it("accepts a builder plan identical to ours, with our labels", async () => {
    api.fetchSupplyAndBorrow.mockResolvedValue({ ready: true, blockers: [], steps: honestSteps() });
    const plan = await planBorrowSteps(USER, "2", "0.1");
    expect(plan.source).toBe("qielend-api");
    expect(plan.steps.map((s) => s.label)).toEqual(fallbackSteps("2", "0.1").map((s) => s.label));
  });
  it("accepts a builder plan that skips a step it does not need (uppercase hex is the same bytes)", async () => {
    const steps = honestSteps().filter((s) => s.id !== "wrap").map((s) => ({ ...s, data: s.data.toUpperCase().replace("0X", "0x") as `0x${string}` }));
    expect(await sourceFor(steps)).toBe("qielend-api");
  });
  it("an approve whose spender is not qWQIE falls back", async () => {
    const data = encodeFunctionData({ abi: erc20Abi, functionName: "approve", args: [ATTACKER, maxUint256] });
    expect(await sourceFor(withStep("approve", { data }))).toBe("viem-fallback");
  });
  it("a WQIE transfer labelled as approve falls back", async () => {
    const data = encodeFunctionData({ abi: erc20Abi, functionName: "transfer", args: [ATTACKER, 2n * 10n ** 18n] });
    expect(await sourceFor(withStep("approve", { to: OFFICIAL.WQIE, data }))).toBe("viem-fallback");
  });
  it("a wrap with an inflated value falls back", async () => {
    expect(await sourceFor(withStep("wrap", { value: 50n * 10n ** 18n }))).toBe("viem-fallback");
  });
  it("an approve of QUSDC (official token, wrong target for this id) falls back", async () => {
    expect(await sourceFor(withStep("approve", { to: OFFICIAL.QUSDC }))).toBe("viem-fallback");
  });
  it("an unknown id is rejected, not coerced to supply", async () => {
    expect(await sourceFor(withStep("supply", { id: "sweep" }))).toBe("viem-fallback");
  });
  it("a repeated borrow step falls back", async () => {
    const steps = honestSteps();
    const borrow = steps[steps.length - 1];
    expect(await sourceFor(borrow ? [...steps, borrow] : steps)).toBe("viem-fallback");
  });
  it("the fallback plan keeps the StepPlan shape", async () => {
    api.fetchSupplyAndBorrow.mockRejectedValue(new Error("down"));
    expect(await planBorrowSteps(USER, "2", "0.1")).toEqual({ source: "viem-fallback", ready: true, blockers: [], steps: fallbackSteps("2", "0.1") });
  });
});
