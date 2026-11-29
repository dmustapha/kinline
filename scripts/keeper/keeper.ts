// File: scripts/keeper/keeper.ts
// Kinline keeper (team-run through Dec 5). Watches KinVault pledges and presses activate, rescue, release.
// It signs nothing else, dry-runs every transaction with eth_call first, never prints the key, is idempotent
// (every pass re-reads chain state), backs off per borrower and action, and holds a single-instance lock.
//
// Run:  pnpm keeper            (loop, polls every POLL_SECONDS)
//       pnpm keeper:once       (one pass then exit: for a free scheduled job)
//       pnpm --filter @kinline/keeper dry   (one pass, eth_call only, sends nothing)
// SAFETY: the keeper is read-only unless KEEPER_ARMED=1 is set. Unset, 0 or anything else means it can never send.
//         KEEPER_WATCH_ONLY=0xabc,0xdef replaces the log-scanned watch list (used for dry passes on a chosen borrower).
import { appendFileSync, readFileSync, unlinkSync, writeFileSync, existsSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import {
  createPublicClient,
  createWalletClient,
  encodeFunctionData,
  formatEther,
  getAbiItem,
  http,
  isAddress,
  parseEventLogs,
  parseEther,
  type Address,
  type Hex,
  type PublicClient,
  type WalletClient,
} from "viem";
import { privateKeyToAccount, type PrivateKeyAccount } from "viem/accounts";
import { kinVaultAbi } from "../../shared/kinvault-abi";
import { explorerTx, QIE_RPC_URL, qieMainnet } from "../../adapters/qie/chain";
import { backoffSeconds, decide, isAllowedAction, isDue, parseWatchOnly, resolveMode, type Action, type Snapshot } from "./decide";

const HERE = dirname(fileURLToPath(import.meta.url));
const LOG_WINDOW = 8_999n; // the RPC caps eth_getLogs at 10,000 blocks
const LOW_GAS = parseEther("0.005");
const pledgedEvent = getAbiItem({ abi: kinVaultAbi, name: "Pledged" });

interface Config {
  rpcUrl: string;
  vault: Address;
  pollSec: number;
  deployBlock: bigint;
  logFile: string;
  stateFile: string;
  lockFile: string;
  once: boolean;
  dryRun: boolean;
  watchOnly: string[] | null;
}

interface State {
  lastBlock: string;
  borrowers: string[];
}

interface Retry {
  failures: number;
  nextAt: number;
}

interface Ctx {
  cfg: Config;
  pc: PublicClient;
  wc: WalletClient;
  account: PrivateKeyAccount;
  state: State;
  retries: Map<string, Retry>;
  lastReason: Map<string, string>;
}

let redactions: string[] = [];
let logFile = "";
let stopping = false;

// ----------------------------------------------------------------------------- logging
function log(event: Record<string, unknown>): void {
  const line = JSON.stringify({ time: new Date().toISOString(), ...event }, (_k, v) =>
    typeof v === "bigint" ? v.toString() : v,
  );
  const safe = redactions.reduce((acc, secret) => acc.split(secret).join("[REDACTED]"), line);
  console.log(safe);
  if (logFile) appendFileSync(logFile, `${safe}\n`);
}

function shortError(err: unknown): string {
  const e = err as { shortMessage?: string; message?: string };
  return (e.shortMessage ?? e.message ?? String(err)).split("\n")[0] ?? "unknown error";
}

// ----------------------------------------------------------------------------- config
function loadConfig(argv: string[], env: NodeJS.ProcessEnv): { cfg: Config; key: Hex } {
  const key = env.KEEPER_PRIVATE_KEY ?? "";
  if (!/^0x[0-9a-fA-F]{64}$/.test(key)) throw new Error("KEEPER_PRIVATE_KEY missing or malformed (value not shown)");
  const vault = env.KIN_VAULT_ADDRESS ?? "";
  if (!isAddress(vault)) throw new Error("KIN_VAULT_ADDRESS missing or not an address");
  const cfg: Config = {
    rpcUrl: env.QIE_RPC_URL ?? QIE_RPC_URL,
    vault,
    pollSec: Number(env.POLL_SECONDS ?? "60"),
    deployBlock: BigInt(env.DEPLOY_BLOCK ?? "0"),
    logFile: env.KEEPER_LOG_FILE ?? join(HERE, "keeper.log"),
    stateFile: env.KEEPER_STATE_FILE ?? join(HERE, "keeper-state.json"),
    lockFile: env.KEEPER_LOCK_FILE ?? join(HERE, ".keeper.lock"),
    once: argv.includes("--once"),
    dryRun: resolveMode(argv, env).dryRun,
    watchOnly: parseWatchOnly(env.KEEPER_WATCH_ONLY),
  };
  if (!cfg.watchOnly && cfg.deployBlock === 0n) throw new Error("DEPLOY_BLOCK must be set (the vault's deploy block) unless KEEPER_WATCH_ONLY is used");
  if (!Number.isFinite(cfg.pollSec) || cfg.pollSec < 5) throw new Error("POLL_SECONDS must be a number of at least 5");
  return { cfg, key: key as Hex };
}

// ----------------------------------------------------------------------------- single-instance lock
function pidAlive(pid: number): boolean {
  try {
    process.kill(pid, 0);
    return true;
  } catch (err) {
    return (err as NodeJS.ErrnoException).code === "EPERM";
  }
}

function acquireLock(path: string): void {
  try {
    writeFileSync(path, String(process.pid), { flag: "wx" });
    return;
  } catch {
    const holder = Number(existsSync(path) ? readFileSync(path, "utf8") : "0");
    if (holder > 0 && pidAlive(holder)) throw new Error(`another keeper instance is running (pid ${holder})`);
    unlinkSync(path);
    writeFileSync(path, String(process.pid), { flag: "wx" });
  }
}

function releaseLock(path: string): void {
  if (existsSync(path) && readFileSync(path, "utf8") === String(process.pid)) unlinkSync(path);
}

// ----------------------------------------------------------------------------- watch list
function loadState(cfg: Config): State {
  const fresh = { lastBlock: (cfg.deployBlock > 0n ? cfg.deployBlock - 1n : 0n).toString(), borrowers: [] as string[] };
  if (!existsSync(cfg.stateFile)) return fresh;
  try {
    return JSON.parse(readFileSync(cfg.stateFile, "utf8")) as State;
  } catch {
    log({ event: "STATE_UNREADABLE", note: "state file unreadable, rescanning from the deploy block" });
    return fresh;
  }
}

async function refreshWatchlist(ctx: Ctx): Promise<void> {
  if (ctx.cfg.watchOnly) {
    ctx.state.borrowers = [...ctx.cfg.watchOnly];
    return;
  }
  const head = await ctx.pc.getBlockNumber();
  let from = BigInt(ctx.state.lastBlock) + 1n;
  while (from <= head && !stopping) {
    const to = from + LOG_WINDOW > head ? head : from + LOG_WINDOW;
    const logs = await ctx.pc.getLogs({ address: ctx.cfg.vault, event: pledgedEvent, fromBlock: from, toBlock: to });
    for (const l of logs) {
      const b = l.args.borrower?.toLowerCase();
      if (b && !ctx.state.borrowers.includes(b)) ctx.state.borrowers.push(b);
    }
    ctx.state.lastBlock = to.toString();
    from = to + 1n;
  }
  writeFileSync(ctx.cfg.stateFile, JSON.stringify(ctx.state));
}

// ----------------------------------------------------------------------------- reads
async function readSnapshot(ctx: Ctx, borrower: Address): Promise<Snapshot> {
  const base = { address: ctx.cfg.vault, abi: kinVaultAbi, args: [borrower] } as const;
  const [pledge, preview, block] = await Promise.all([
    ctx.pc.readContract({ ...base, functionName: "pledges" }),
    ctx.pc.readContract({ ...base, functionName: "previewRescue" }),
    ctx.pc.getBlock(),
  ]);
  return {
    amount: pledge[1],
    active: pledge[4],
    expiry: BigInt(pledge[2]),
    debt: preview[1],
    allowed: preview[4],
    nowSec: block.timestamp,
  };
}

// ----------------------------------------------------------------------------- send
async function execute(ctx: Ctx, action: Action, borrower: Address): Promise<void> {
  if (!isAllowedAction(action)) throw new Error(`action ${action} is not allowed`);
  const data = encodeFunctionData({ abi: kinVaultAbi, functionName: action, args: [borrower] });
  await ctx.pc.call({ account: ctx.account, to: ctx.cfg.vault, data }); // eth_call dry run, throws on revert
  if (ctx.cfg.dryRun) {
    log({ event: "DRY_RUN_OK", action, borrower, note: "WOULD PRESS, eth_call passed, nothing sent (KEEPER_ARMED is not 1)" });
    return;
  }
  const hash = await ctx.wc.sendTransaction({ account: ctx.account, chain: qieMainnet, to: ctx.cfg.vault, data });
  const receipt = await ctx.pc.waitForTransactionReceipt({ hash, timeout: 90_000 });
  if (receipt.status !== "success") throw new Error(`transaction ${hash} reverted`);
  const rescued = parseEventLogs({ abi: kinVaultAbi, logs: receipt.logs, eventName: "Rescued" })[0]?.args;
  log({ event: "SENT", action, borrower, tx: hash, url: explorerTx(hash), gasUsed: receipt.gasUsed, rescued });
}

function noteFailure(ctx: Ctx, key: string, err: unknown): void {
  const prev = ctx.retries.get(key)?.failures ?? 0;
  const failures = prev + 1;
  const wait = backoffSeconds(failures);
  ctx.retries.set(key, { failures, nextAt: Math.floor(Date.now() / 1000) + wait });
  log({ event: "FAILED", key, failures, retryInSec: wait, error: shortError(err) });
}

// ----------------------------------------------------------------------------- one borrower, one pass
async function processBorrower(ctx: Ctx, borrower: Address): Promise<void> {
  const snap = await readSnapshot(ctx, borrower);
  const d = decide(snap);
  if (d.reason === "NO_PLEDGE") ctx.state.borrowers = ctx.state.borrowers.filter((b) => b !== borrower.toLowerCase());
  if (d.action === "none") {
    if (ctx.lastReason.get(borrower) !== d.reason) log({ event: "IDLE", borrower, reason: d.reason });
    ctx.lastReason.set(borrower, d.reason);
    return;
  }
  const key = `${borrower}:${d.action}`;
  if (!isDue(Math.floor(Date.now() / 1000), ctx.retries.get(key)?.nextAt)) return;
  try {
    log({ event: "ACTING", action: d.action, borrower, reason: d.reason });
    await execute(ctx, d.action, borrower);
    ctx.retries.delete(key);
  } catch (err) {
    noteFailure(ctx, key, err);
  }
}

async function checkGas(ctx: Ctx): Promise<void> {
  const bal = await ctx.pc.getBalance({ address: ctx.account.address });
  if (bal < LOW_GAS) log({ event: "LOW_GAS", keeper: ctx.account.address, balanceQie: formatEther(bal) });
}

async function tick(ctx: Ctx): Promise<void> {
  await refreshWatchlist(ctx).catch((err) => log({ event: "WATCHLIST_ERROR", error: shortError(err), note: "using the last known watch list" }));
  await checkGas(ctx);
  for (const b of [...ctx.state.borrowers]) {
    if (stopping) return;
    await processBorrower(ctx, b as Address).catch((err) => log({ event: "ERROR", borrower: b, error: shortError(err) }));
  }
  writeFileSync(ctx.cfg.stateFile, JSON.stringify(ctx.state));
}

// ----------------------------------------------------------------------------- main
async function sleepInterruptible(seconds: number): Promise<void> {
  for (let i = 0; i < seconds && !stopping; i++) await new Promise((r) => setTimeout(r, 1000));
}

function buildContext(cfg: Config, key: Hex): Ctx {
  const account = privateKeyToAccount(key);
  const transport = http(cfg.rpcUrl);
  return {
    cfg,
    account,
    pc: createPublicClient({ chain: qieMainnet, transport }) as PublicClient,
    wc: createWalletClient({ chain: qieMainnet, transport, account }),
    state: loadState(cfg),
    retries: new Map(),
    lastReason: new Map(),
  };
}

async function main(): Promise<void> {
  const { cfg, key } = loadConfig(process.argv.slice(2), process.env);
  redactions = [key, key.slice(2)];
  logFile = cfg.logFile;
  acquireLock(cfg.lockFile);
  const stop = () => {
    stopping = true;
  };
  process.on("SIGINT", stop);
  process.on("SIGTERM", stop);
  const ctx = buildContext(cfg, key);
  log({ event: "START", keeper: ctx.account.address, vault: cfg.vault, once: cfg.once, armed: !cfg.dryRun, watchOnly: cfg.watchOnly?.length ?? 0 });
  try {
    do {
      await tick(ctx).catch((err) => log({ event: "TICK_ERROR", error: shortError(err) }));
      if (!cfg.once) await sleepInterruptible(cfg.pollSec);
    } while (!cfg.once && !stopping);
  } finally {
    releaseLock(cfg.lockFile);
    log({ event: "STOP" });
  }
}

main().catch((err) => {
  console.error(`keeper failed to start: ${shortError(err)}`);
  process.exit(1);
});
