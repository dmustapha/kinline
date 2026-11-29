// File: web/lib/engine/steps.ts
// Builds the guided borrow steps. First choice is the QIELend unsigned-transaction builder (adapters/qie/qielend-api.ts);
// if the API is unreachable, answers with an unexpected shape, or returns any call that is not byte for byte the one we
// build from ABIs with viem, the viem steps are used instead.
// Every step is verified by what changed on chain, never by the receipt alone: QIELend returns a failure code, not a revert.
import { encodeFunctionData, parseUnits, type Address, type Hex } from "viem";
import { fetchSupplyAndBorrow } from "@adapters/qie/qielend-api";
import { OFFICIAL } from "@adapters/qie/chain";
import { comptrollerUserAbi, erc20Abi, qTokenUserAbi, wqieAbi } from "../abis";

export interface Step {
  id: "wrap" | "approve" | "supply" | "enter" | "borrow" | "repay-approve" | "repay";
  label: string;
  to: Address;
  data: Hex;
  value: bigint;
}

export interface StepPlan {
  source: "qielend-api" | "viem-fallback";
  ready: boolean;
  blockers: string[];
  steps: Step[];
}

const LABELS: Record<string, string> = {
  wrap: "Wrap your QIE into WQIE (1 to 1)",
  approve: "Let QIELend take that WQIE",
  supply: "Deposit it as collateral",
  enter: "Switch collateral on",
  borrow: "Borrow dollars (QUSDC)",
};

export function fallbackSteps(qieIn: string, borrowQusdc: string): Step[] {
  const wqieAmount = parseUnits(qieIn, 18);
  const borrowAmount = parseUnits(borrowQusdc, 6);
  return [
    { id: "wrap", label: LABELS.wrap ?? "", to: OFFICIAL.WQIE, value: wqieAmount, data: encodeFunctionData({ abi: wqieAbi, functionName: "deposit" }) },
    { id: "approve", label: LABELS.approve ?? "", to: OFFICIAL.WQIE, value: 0n, data: encodeFunctionData({ abi: erc20Abi, functionName: "approve", args: [OFFICIAL.qWQIE, wqieAmount] }) },
    { id: "supply", label: LABELS.supply ?? "", to: OFFICIAL.qWQIE, value: 0n, data: encodeFunctionData({ abi: qTokenUserAbi, functionName: "mint", args: [wqieAmount] }) },
    { id: "enter", label: LABELS.enter ?? "", to: OFFICIAL.COMPTROLLER, value: 0n, data: encodeFunctionData({ abi: comptrollerUserAbi, functionName: "enterMarkets", args: [[OFFICIAL.qWQIE]] }) },
    { id: "borrow", label: LABELS.borrow ?? "", to: OFFICIAL.qQUSDC, value: 0n, data: encodeFunctionData({ abi: qTokenUserAbi, functionName: "borrow", args: [borrowAmount] }) },
  ];
}

const ALLOWED_TARGETS: ReadonlySet<string> = new Set(
  [OFFICIAL.WQIE, OFFICIAL.qWQIE, OFFICIAL.qQUSDC, OFFICIAL.COMPTROLLER, OFFICIAL.QUSDC].map((a) => a.toLowerCase()),
);

/** The builder is a third-party API: a step may only call the official WQIE, qWQIE, qQUSDC, comptroller or QUSDC contracts. */
export function onlyOfficialTargets(steps: readonly { to: string }[]): boolean {
  return steps.every((s) => ALLOWED_TARGETS.has(s.to.toLowerCase()));
}

/** Ids the live builder uses that differ from ours for the same call (wire W-3: it answers `enableCollateral` where we say `enter`).
 * The alias only renames; the call still has to be byte for byte ours. */
const BUILDER_ID_ALIAS: Readonly<Record<string, string>> = { enableCollateral: "enter" };

const sameHex = (a: string, b: string): boolean => a.toLowerCase() === b.toLowerCase();

/**
 * The builder is a third-party API and the user signs what it returns under our label, so checking the target is not
 * enough (an approve to an attacker on an official token would pass). Every builder step must be, byte for byte, the
 * call we would build ourselves for the same id: same target, same calldata, same value. Unknown ids, repeats and
 * out-of-order steps are rejected. Returns our own steps (our labels) for the ids the builder sent, or null.
 */
export function verifyBuilderSteps(builder: readonly { id: string; to: string; data: string; value: bigint }[], expected: readonly Step[]): Step[] | null {
  const verified: Step[] = [];
  let lastIndex = -1;
  for (const s of builder) {
    const index = expected.findIndex((e) => e.id === (BUILDER_ID_ALIAS[s.id] ?? s.id));
    const ours = expected[index];
    if (!ours || index <= lastIndex) return null;
    if (!sameHex(ours.to, s.to) || !sameHex(ours.data, s.data) || ours.value !== s.value) return null;
    verified.push(ours);
    lastIndex = index;
  }
  return verified;
}

export async function planBorrowSteps(address: Address, qieIn: string, borrowQusdc: string): Promise<StepPlan> {
  try {
    const plan = await fetchSupplyAndBorrow(address, qieIn, borrowQusdc);
    if (plan.steps.length === 0 && plan.ready) throw new Error("builder returned no steps");
    const steps = verifyBuilderSteps(plan.steps, fallbackSteps(qieIn, borrowQusdc));
    if (!steps) throw new Error("builder returned a step that differs from the calls we build ourselves");
    return { source: "qielend-api", ready: plan.ready, blockers: plan.blockers, steps };
  } catch {
    return { source: "viem-fallback", ready: true, blockers: [], steps: fallbackSteps(qieIn, borrowQusdc) };
  }
}

export function repayMaxSteps(debtRaw: bigint): Step[] {
  const padded = debtRaw + debtRaw / 1000n + 1n; // interest accrues between the read and the mined block; the market caps at the real debt
  return [
    { id: "repay-approve", label: "Let QIELend take the dollars", to: OFFICIAL.QUSDC, value: 0n, data: encodeFunctionData({ abi: erc20Abi, functionName: "approve", args: [OFFICIAL.qQUSDC, padded] }) },
    { id: "repay", label: "Repay the loan in full", to: OFFICIAL.qQUSDC, value: 0n, data: encodeFunctionData({ abi: qTokenUserAbi, functionName: "repayBorrow", args: [2n ** 256n - 1n] }) },
  ];
}

/** After a step mined, did the chain change the way the step promised? Pure so it can be tested. */
export function stepTookEffect(id: Step["id"], before: { debt: bigint; supplied: bigint }, after: { debt: bigint; supplied: bigint }): boolean {
  if (id === "borrow") return after.debt > before.debt;
  if (id === "supply") return after.supplied > before.supplied;
  if (id === "repay") return after.debt < before.debt || after.debt === 0n;
  return true;
}
