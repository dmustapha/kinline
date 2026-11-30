// File: scripts/seed-demo.ts
// Builds the TEAM near-line demo position from REAL transactions (wrap, approve, mint, enter markets, borrow) so that the
// guarded health lands near 1.18, under the 1.25 rescue line, without moving any price. Never fabricates state:
// if the real transactions cannot reach the band the script exits non-zero with SEED_UNREACHABLE.
// The position is a TEAM wallet, labelled in team-wallets.json, and is disclosed as built above the safe cap on purpose.
//
// Run on Dami's machine only (keys live in the gitignored .env.team):
//   pnpm seed:plan                         prints the exact transactions, sends nothing
//   KIN_SPEND_CONFIRMED=yes pnpm seed:execute   sends only the missing steps (idempotent: it reads chain state first)
// Env: TEAM_A_PRIVATE_KEY (execute), SEED_ADDRESS (plan without a key), SEED_QIE (collateral, default 3), SEED_TARGET_HF (default 1.18)
import { fileURLToPath } from "node:url";
import { resolve } from "node:path";
import { createPublicClient, createWalletClient, encodeFunctionData, formatUnits, http, isAddress, parseAbi, parseEther, parseUnits, type Address, type Hex } from "viem";
import { privateKeyToAccount } from "viem/accounts";
import { comptrollerAbi, feedAbi, pairAbi, qTokenAbi } from "../shared/kinvault-abi";
import { OFFICIAL, QIE_RPC_URL, explorerTx, qieMainnet } from "../adapters/qie/chain";

const wqieAbi = parseAbi(["function deposit() payable", "function approve(address spender, uint256 amount) returns (bool)", "function balanceOf(address owner) view returns (uint256)", "function allowance(address owner, address spender) view returns (uint256)"]);
const mintAbi = parseAbi(["function mint(uint256 mintAmount) returns (uint256)", "function borrow(uint256 borrowAmount) returns (uint256)", "function balanceOf(address owner) view returns (uint256)", "function exchangeRateStored() view returns (uint256)"]);
const enterAbi = parseAbi(["function enterMarkets(address[] qTokens) returns (uint256[])", "function checkMembership(address account, address qToken) view returns (bool)"]);

const client = createPublicClient({ chain: qieMainnet, transport: http(process.env.QIE_RPC_URL ?? QIE_RPC_URL) });
const GAS_FLOOR = parseEther("0.01");
export const SEED_QIE_CAP = 5; // most QIE one seed run may wrap (the runbook uses 3)
export const SEED_HF_MIN = 1.1;
export const SEED_HF_MAX = 1.24;

interface Planned { id: string; label: string; to: Address; data: Hex; value: bigint }

/** Underlying WQIE behind a qWQIE share balance, the Compound way: shares * exchangeRateStored / 1e18. */
export function underlyingOf(shares: bigint, exchangeRateStored: bigint): bigint {
  return (shares * exchangeRateStored) / 10n ** 18n;
}

async function worseOfPrice(): Promise<number> {
  const [round, reserves] = await Promise.all([
    client.readContract({ address: OFFICIAL.FEED_QIE_USD, abi: feedAbi, functionName: "latestRoundData" }),
    client.readContract({ address: OFFICIAL.PAIR_WQIE_QUSDC, abi: pairAbi, functionName: "getReserves" }),
  ]);
  const feed = Number(round[1]) / 1e8;
  const pool = Number(reserves[1]) / 1e6 / (Number(reserves[0]) / 1e18);
  return Math.min(feed, pool);
}

/** `wqieWanted` is the collateral this run needs. A leftover dust share balance is NOT a supplied position:
 * redeeming a position out leaves a few wei of shares behind, and counting those as collateral made the plan skip
 * wrap, approve and mint and go straight to a borrow that QIELend then rejected with Failure(3, 14, 4). */
async function readState(who: Address, wqieWanted: bigint) {
  const [debt, shares, rate, entered, market, wqieBalance, allowance] = await Promise.all([
    client.readContract({ address: OFFICIAL.qQUSDC, abi: qTokenAbi, functionName: "borrowBalanceStored", args: [who] }),
    client.readContract({ address: OFFICIAL.qWQIE, abi: mintAbi, functionName: "balanceOf", args: [who] }),
    client.readContract({ address: OFFICIAL.qWQIE, abi: mintAbi, functionName: "exchangeRateStored" }),
    client.readContract({ address: OFFICIAL.COMPTROLLER, abi: enterAbi, functionName: "checkMembership", args: [who, OFFICIAL.qWQIE] }),
    client.readContract({ address: OFFICIAL.COMPTROLLER, abi: comptrollerAbi, functionName: "markets", args: [OFFICIAL.qWQIE] }),
    client.readContract({ address: OFFICIAL.WQIE, abi: wqieAbi, functionName: "balanceOf", args: [who] }),
    client.readContract({ address: OFFICIAL.WQIE, abi: wqieAbi, functionName: "allowance", args: [who, OFFICIAL.qWQIE] }),
  ]);
  const suppliedUnderlying = underlyingOf(shares, rate);
  return { debt, supplied: suppliedUnderlying >= wqieWanted, suppliedUnderlying, entered, wqieBalance, allowance, cf: Number(formatUnits(market[1], 18)) };
}

/** Refuses a typo before anything is sent: the band is only checked after the borrow otherwise. */
export function validateSeedParams(qieIn: string, targetHf: number): void {
  const qie = Number(qieIn);
  if (!Number.isFinite(qie) || qie <= 0 || qie > SEED_QIE_CAP) throw new Error(`SEED_QIE must be above 0 and at most ${SEED_QIE_CAP} (got ${qieIn})`);
  if (!Number.isFinite(targetHf) || targetHf < SEED_HF_MIN || targetHf > SEED_HF_MAX) {
    throw new Error(`SEED_TARGET_HF must be between ${SEED_HF_MIN} and ${SEED_HF_MAX} (got ${targetHf})`);
  }
}

export interface SeedState { debt: bigint; supplied: boolean; entered: boolean; wqieBalance: bigint; allowance: bigint }

/** Wrap and approve only cover what is missing, so a re-run after a failed mint does not wrap a second time. */
export function plan(qieIn: string, targetDebtRaw: bigint, state: SeedState): Planned[] {
  const wqie = parseUnits(qieIn, 18);
  const steps: Planned[] = [];
  if (!state.supplied) {
    if (state.wqieBalance < wqie) steps.push({ id: "wrap", label: `wrap ${formatUnits(wqie - state.wqieBalance, 18)} QIE`, to: OFFICIAL.WQIE, value: wqie - state.wqieBalance, data: encodeFunctionData({ abi: wqieAbi, functionName: "deposit" }) });
    if (state.allowance < wqie) steps.push({ id: "approve", label: "approve qWQIE", to: OFFICIAL.WQIE, value: 0n, data: encodeFunctionData({ abi: wqieAbi, functionName: "approve", args: [OFFICIAL.qWQIE, wqie] }) });
    steps.push({ id: "mint", label: "supply to QIELend", to: OFFICIAL.qWQIE, value: 0n, data: encodeFunctionData({ abi: mintAbi, functionName: "mint", args: [wqie] }) });
  }
  if (!state.entered) steps.push({ id: "enter", label: "enter the qWQIE market", to: OFFICIAL.COMPTROLLER, value: 0n, data: encodeFunctionData({ abi: enterAbi, functionName: "enterMarkets", args: [[OFFICIAL.qWQIE]] }) });
  if (targetDebtRaw > state.debt) steps.push({ id: "borrow", label: `borrow ${formatUnits(targetDebtRaw - state.debt, 6)} QUSDC`, to: OFFICIAL.qQUSDC, value: 0n, data: encodeFunctionData({ abi: mintAbi, functionName: "borrow", args: [targetDebtRaw - state.debt] }) });
  return steps;
}

async function main(): Promise<void> {
  const mode = process.argv.includes("--execute") ? "execute" : "plan";
  const key = process.env.TEAM_A_PRIVATE_KEY as Hex | undefined;
  const account = key && /^0x[0-9a-fA-F]{64}$/.test(key) ? privateKeyToAccount(key) : null;
  const who = (account?.address ?? process.env.SEED_ADDRESS) as Address | undefined;
  if (!who || !isAddress(who)) throw new Error("Set SEED_ADDRESS (plan) or TEAM_A_PRIVATE_KEY in .env.team (execute)");
  const qieIn = process.env.SEED_QIE ?? "3";
  const targetHf = Number(process.env.SEED_TARGET_HF ?? "1.18");
  validateSeedParams(qieIn, targetHf);
  if (mode === "execute" && !account) throw new Error("execute needs TEAM_A_PRIVATE_KEY");
  if (mode === "execute" && process.env.KIN_SPEND_CONFIRMED !== "yes") throw new Error("refusing to send: set KIN_SPEND_CONFIRMED=yes after Dami confirms the spend");
  const price = await worseOfPrice();
  const wqieWanted = parseUnits(qieIn, 18);
  const state = await readState(who, wqieWanted);
  const collateralUsd = Number(qieIn) * price * state.cf;
  const targetDebtRaw = BigInt(Math.floor((collateralUsd / targetHf) * 1e6));
  const steps = plan(qieIn, targetDebtRaw, state);
  console.log(`address ${who}  worse-of price ${price.toFixed(6)}  collateral on QIELend ${formatUnits(state.suppliedUnderlying, 18)} WQIE  target debt ${formatUnits(targetDebtRaw, 6)} QUSDC  target health ${targetHf}`);
  for (const [i, s] of steps.entries()) console.log(`${i + 1}. ${s.label}`);
  if (steps.length === 0) console.log("nothing to do: the position is already at or above the target debt");
  if (mode === "plan") return;
  if (!account) throw new Error("execute needs TEAM_A_PRIVATE_KEY"); // narrows the type; already enforced above
  if ((await client.getBalance({ address: who })) < GAS_FLOOR) throw new Error("balance below the 0.01 QIE gas floor");
  const wallet = createWalletClient({ account, chain: qieMainnet, transport: http(process.env.QIE_RPC_URL ?? QIE_RPC_URL) });
  for (const s of steps) {
    const hash = await wallet.sendTransaction({ to: s.to, data: s.data, value: s.value });
    const receipt = await client.waitForTransactionReceipt({ hash });
    console.log(`${s.id} ${receipt.status} ${explorerTx(hash)}`);
    if (receipt.status !== "success") throw new Error(`${s.id} reverted`);
  }
  const after = await readState(who, wqieWanted);
  const hf = after.debt === 0n ? Infinity : (Number(qieIn) * price * after.cf) / Number(formatUnits(after.debt, 6));
  console.log(`debt ${formatUnits(after.debt, 6)} QUSDC  guarded health ${hf.toFixed(3)}`);
  if (!(hf >= 1.1 && hf <= 1.24)) {
    console.error("SEED_UNREACHABLE: the real transactions did not land the position in the 1.10 to 1.24 band; nothing is displayed as if it did");
    process.exit(2);
  }
  console.log("SEEDED: a real position near the rescue line. Add it to team-wallets.json with its funding tx.");
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main().catch((err) => {
    console.error(`seed-demo failed: ${(err as Error).message}`);
    process.exit(1);
  });
}
