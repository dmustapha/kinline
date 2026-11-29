// File: web/lib/census.ts
// Census I/O shell. Reads qQUSDC and KinVault logs through Blockscout (the RPC caps getLogs at 10,000 blocks),
// reads live debt over RPC, classifies funding hops, and serves a stamped cache when Blockscout is down.
import { decodeEventLog, getAbiItem, toEventSelector, type Address } from "viem";
import { kinVaultAbi, qTokenAbi } from "@shared/kinvault-abi";
import { getLogs, wordAsAddress, type RawLog } from "@adapters/qie/blockscout";
import { QIE_EXPLORER_URL } from "@adapters/qie/chain";
import { publicClient, OFFICIAL } from "./chain";
import { DEPLOY_BLOCK, KIN_VAULT } from "./config";
import { TEAM_WALLETS, teamSet } from "./team";
import { computeCensus, distinct, findFundedByTeam, type Census, type PledgeEvt, type ReleaseRow, type RescueRow } from "./census-core";

const CACHE_TTL_MS = 60_000;
/** Overall budget for one compute, well inside the route's maxDuration of 60 s, so the stale fallback always gets to run. */
export const COMPUTE_DEADLINE_MS = 40_000;
const NO_TRANSACTIONS = "No transactions found";

interface Snapshot { at: number; value: Census }
let cache: Snapshot | null = null;
let inflight: Promise<Snapshot> | null = null;

const qTopic = (name: "Borrow" | "RepayBorrow" | "LiquidateBorrow") => toEventSelector(getAbiItem({ abi: qTokenAbi, name }));
const vTopic = (name: "Pledged" | "Rescued" | "Released") => toEventSelector(getAbiItem({ abi: kinVaultAbi, name }));

interface TxListItem { from: string; to: string; value: string; isError?: string }

/**
 * Addresses that sent QIE to `address` (from the first 50 normal transactions). Blockscout account module.
 * Fails closed: a rate limit, an HTTP error or a non-list answer throws, so the census never downgrades a tier.
 */
async function incomingFunders(address: string, signal: AbortSignal): Promise<string[]> {
  const url = `${QIE_EXPLORER_URL}/api?module=account&action=txlist&address=${address}&sort=asc&page=1&offset=50`;
  const res = await fetch(url, { signal: AbortSignal.any([signal, AbortSignal.timeout(15_000)]) });
  if (!res.ok) throw new Error(`funding lookup for ${address} answered HTTP ${res.status}`);
  const body = (await res.json()) as { message?: string; result?: TxListItem[] | string | null };
  if (!Array.isArray(body.result)) {
    if (body.message === NO_TRANSACTIONS) return [];
    throw new Error(`funding lookup for ${address} failed: ${body.message ?? "no result list"}`);
  }
  const self = address.toLowerCase();
  return body.result.filter((t) => t.to?.toLowerCase() === self && t.value !== "0" && t.isError !== "1").map((t) => t.from.toLowerCase());
}

function decodeVault(log: RawLog) {
  return decodeEventLog({ abi: kinVaultAbi, data: log.data as `0x${string}`, topics: log.topics as [`0x${string}`, ...`0x${string}`[]] });
}

async function readVaultEvents(vault: Address, toBlock: number, signal: AbortSignal) {
  const base = { address: vault, fromBlock: DEPLOY_BLOCK, toBlock, signal };
  const [pl, rs, rl] = await Promise.all([
    getLogs({ ...base, topic0: vTopic("Pledged") }),
    getLogs({ ...base, topic0: vTopic("Rescued") }),
    getLogs({ ...base, topic0: vTopic("Released") }),
  ]);
  const pledges: PledgeEvt[] = [];
  for (const l of pl) {
    const e = decodeVault(l);
    if (e.eventName === "Pledged") pledges.push({ borrower: e.args.borrower, backer: e.args.backer, amount: e.args.amount.toString(), tx: l.transactionHash, block: Number(BigInt(l.blockNumber)) });
  }
  const rescues: RescueRow[] = [];
  for (const l of rs) {
    const e = decodeVault(l);
    if (e.eventName === "Rescued") rescues.push({ borrower: e.args.borrower, caller: e.args.caller, repaid: e.args.repaid.toString(), tip: e.args.tip.toString(), debtAfter: e.args.debtAfter.toString(), tx: l.transactionHash, block: Number(BigInt(l.blockNumber)) });
  }
  const releases: ReleaseRow[] = [];
  for (const l of rl) {
    const e = decodeVault(l);
    if (e.eventName === "Released") releases.push({ borrower: e.args.borrower, backer: e.args.backer, amount: e.args.amount.toString(), why: e.args.why, tx: l.transactionHash, block: Number(BigInt(l.blockNumber)) });
  }
  return { pledges, rescues, releases };
}

/** Pledges read at the same pinned block as the logs and debts, so the snapshot is one consistent block. */
async function countActive(vault: Address, borrowers: string[], block: number): Promise<number> {
  const now = Math.floor(Date.now() / 1000);
  const views = await Promise.all(
    borrowers.map((b) => publicClient.readContract({ address: vault, abi: kinVaultAbi, functionName: "pledges", args: [b as Address], blockNumber: BigInt(block) })),
  );
  return views.filter(([, amount, expiry, , active]) => amount > 0n && active && Number(expiry) > now).length;
}

async function readMarket(block: number, signal: AbortSignal) {
  const qParams = (name: "Borrow" | "RepayBorrow" | "LiquidateBorrow") => ({ address: OFFICIAL.qQUSDC, topic0: qTopic(name), toBlock: block, signal });
  const [borrowLogs, repayLogs, liqLogs] = await Promise.all([getLogs(qParams("Borrow")), getLogs(qParams("RepayBorrow")), getLogs(qParams("LiquidateBorrow"))]);
  const borrows = borrowLogs.map((l) => ({ borrower: wordAsAddress(l.data, 0), tx: l.transactionHash, block: Number(BigInt(l.blockNumber)) }));
  const repays = repayLogs.map((l) => ({ payer: wordAsAddress(l.data, 0), borrower: wordAsAddress(l.data, 1), tx: l.transactionHash }));
  const ever = distinct(borrows.map((b) => b.borrower));
  const debts = await Promise.all(ever.map((b) => publicClient.readContract({ address: OFFICIAL.qQUSDC, abi: qTokenAbi, functionName: "borrowBalanceStored", args: [b as Address], blockNumber: BigInt(block) })));
  const liveDebt = Object.fromEntries(ever.map((a, i) => [a, debts[i] ?? 0n]));
  return { borrows, repays, liquidations: liqLogs.length, liveDebt };
}

async function compute(signal: AbortSignal): Promise<Census> {
  const block = Number(await publicClient.getBlockNumber());
  const market = await readMarket(block, signal);
  const vault = KIN_VAULT ? await readVaultEvents(KIN_VAULT, block, signal) : { pledges: [], rescues: [], releases: [] };
  const touched = distinct([...vault.pledges.flatMap((p) => [p.borrower, p.backer]), ...vault.rescues.map((r) => r.borrower)]);
  const fundedByTeam = await findFundedByTeam(touched, teamSet(), (a) => incomingFunders(a, signal));
  const activePledges = KIN_VAULT ? await countActive(KIN_VAULT, distinct(vault.pledges.map((p) => p.borrower)), block) : 0;
  return computeCensus({
    block, deployed: KIN_VAULT !== null, ...market,
    team: TEAM_WALLETS, fundedByTeam, pledges: vault.pledges, activePledges, rescues: vault.rescues, releases: vault.releases,
  });
}

/** Runs `work` under one shared AbortController and rejects once `ms` has passed, whatever `work` is waiting on. */
function withDeadline<T>(work: (signal: AbortSignal) => Promise<T>, ms: number): Promise<T> {
  const controller = new AbortController();
  let timer: ReturnType<typeof setTimeout> | undefined;
  const deadline = new Promise<never>((_, reject) => {
    timer = setTimeout(() => {
      const err = new Error(`census compute took longer than ${ms} ms`);
      controller.abort(err);
      reject(err);
    }, ms);
  });
  return Promise.race([work(controller.signal), deadline]).finally(() => clearTimeout(timer));
}

/** One compute at a time per instance: concurrent callers share the same promise instead of stampeding the explorer. */
function sharedCompute(deadlineMs: number): Promise<Snapshot> {
  if (!inflight) {
    const at = Date.now();
    inflight = withDeadline(compute, deadlineMs)
      .then((value) => (cache = { at, value }))
      .finally(() => {
        inflight = null;
      });
  }
  return inflight;
}

export interface CensusResult { census: Census; stale: boolean; servedAt: number }

/** Fresh census, or the last good one marked stale when the explorer or RPC is down or slow. Throws only when there is nothing to show. */
export async function getCensus(options: { deadlineMs?: number } = {}): Promise<CensusResult> {
  if (cache && Date.now() - cache.at < CACHE_TTL_MS) return { census: cache.value, stale: false, servedAt: cache.at };
  try {
    const fresh = await sharedCompute(options.deadlineMs ?? COMPUTE_DEADLINE_MS);
    return { census: fresh.value, stale: false, servedAt: fresh.at };
  } catch (err) {
    if (cache) return { census: cache.value, stale: true, servedAt: cache.at };
    throw err;
  }
}
