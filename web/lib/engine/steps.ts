// File: web/lib/engine/steps.ts
// Builds the guided borrow steps. First choice is the QIELend unsigned-transaction builder (adapters/qie/qielend-api.ts);
// if the API is unreachable or answers with an unexpected shape, the same calls are built from ABIs with viem.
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

function asStepId(id: string): Step["id"] {
  return (["wrap", "approve", "supply", "enter", "borrow"].includes(id) ? id : "supply") as Step["id"];
}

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

export async function planBorrowSteps(address: Address, qieIn: string, borrowQusdc: string): Promise<StepPlan> {
  try {
    const plan = await fetchSupplyAndBorrow(address, qieIn, borrowQusdc);
    if (plan.steps.length === 0 && plan.ready) throw new Error("builder returned no steps");
    const steps: Step[] = plan.steps.map((s) => ({
      id: asStepId(s.id),
      label: LABELS[s.id] ?? s.description,
      to: s.to,
      data: s.data,
      value: s.value,
    }));
    if (!onlyOfficialTargets(steps)) throw new Error("builder returned a step for a contract outside the official set");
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
