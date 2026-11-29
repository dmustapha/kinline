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
import { readPledge } from "./vault";

const CACHE_TTL_MS = 60_000;
let cache: { at: number; value: Census } | null = null;

const qTopic = (name: "Borrow" | "RepayBorrow" | "LiquidateBorrow") => toEventSelector(getAbiItem({ abi: qTokenAbi, name }));
const vTopic = (name: "Pledged" | "Rescued" | "Released") => toEventSelector(getAbiItem({ abi: kinVaultAbi, name }));

interface TxListItem { from: string; to: string; value: string; isError?: string }

/** Addresses that sent QIE to `address` (first 50 incoming transfers). Blockscout account module. */
async function incomingFunders(address: string): Promise<string[]> {
  const url = `${QIE_EXPLORER_URL}/api?module=account&action=txlist&address=${address}&sort=asc&page=1&offset=50`;
  const res = await fetch(url, { signal: AbortSignal.timeout(15_000) });
  if (!res.ok) return [];
  const body = (await res.json()) as { result?: TxListItem[] | string };
  if (!Array.isArray(body.result)) return [];
  return body.result.filter((t) => t.to?.toLowerCase() === address.toLowerCase() && t.value !== "0" && t.isError !== "1").map((t) => t.from.toLowerCase());
}

function decodeVault(log: RawLog) {
  return decodeEventLog({ abi: kinVaultAbi, data: log.data as `0x${string}`, topics: log.topics as [`0x${string}`, ...`0x${string}`[]] });
}

async function readVaultEvents(vault: Address, toBlock: number) {
  const base = { address: vault, fromBlock: DEPLOY_BLOCK, toBlock };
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

async function countActive(borrowers: string[]): Promise<number> {
  const now = Math.floor(Date.now() / 1000);
  const views = await Promise.all(borrowers.map((b) => readPledge(b as Address)));
  return views.filter((p) => p.amount > 0n && p.active && p.expiry > now).length;
}

async function compute(): Promise<Census> {
  const block = Number(await publicClient.getBlockNumber());
  const qParams = (name: "Borrow" | "RepayBorrow" | "LiquidateBorrow") => ({ address: OFFICIAL.qQUSDC, topic0: qTopic(name), toBlock: block });
  const [borrowLogs, repayLogs, liqLogs] = await Promise.all([getLogs(qParams("Borrow")), getLogs(qParams("RepayBorrow")), getLogs(qParams("LiquidateBorrow"))]);
  const borrows = borrowLogs.map((l) => ({ borrower: wordAsAddress(l.data, 0), tx: l.transactionHash, block: Number(BigInt(l.blockNumber)) }));
  const repays = repayLogs.map((l) => ({ payer: wordAsAddress(l.data, 0), borrower: wordAsAddress(l.data, 1), tx: l.transactionHash }));
  const ever = distinct(borrows.map((b) => b.borrower));
  const debts = await Promise.all(ever.map((b) => publicClient.readContract({ address: OFFICIAL.qQUSDC, abi: qTokenAbi, functionName: "borrowBalanceStored", args: [b as Address], blockNumber: BigInt(block) })));
  const liveDebt = Object.fromEntries(ever.map((a, i) => [a, debts[i] ?? 0n]));
  const vault = KIN_VAULT ? await readVaultEvents(KIN_VAULT, block) : { pledges: [], rescues: [], releases: [] };
  const touched = distinct([...vault.pledges.flatMap((p) => [p.borrower, p.backer]), ...vault.rescues.map((r) => r.borrower)]);
  const fundedByTeam = await findFundedByTeam(touched, teamSet(), incomingFunders);
  const activePledges = KIN_VAULT ? await countActive(distinct(vault.pledges.map((p) => p.borrower))) : 0;
  return computeCensus({
    block, deployed: KIN_VAULT !== null, borrows, repays, liquidations: liqLogs.length, liveDebt,
    team: TEAM_WALLETS, fundedByTeam, pledges: vault.pledges, activePledges, rescues: vault.rescues, releases: vault.releases,
  });
}

export interface CensusResult { census: Census; stale: boolean; servedAt: number }

/** Fresh census, or the last good one marked stale when the explorer or RPC is down. Throws only when there is nothing to show. */
export async function getCensus(): Promise<CensusResult> {
  const now = Date.now();
  if (cache && now - cache.at < CACHE_TTL_MS) return { census: cache.value, stale: false, servedAt: cache.at };
  try {
    const value = await compute();
    cache = { at: now, value };
    return { census: value, stale: false, servedAt: now };
  } catch (err) {
    if (cache) return { census: cache.value, stale: true, servedAt: cache.at };
    throw err;
  }
}
