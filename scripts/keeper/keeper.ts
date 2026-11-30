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
import { execFileSync } from "node:child_process";
import { appendFileSync, linkSync, readFileSync, renameSync, unlinkSync, writeFileSync, existsSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import {
  createPublicClient,
  createWalletClient,
  encodeFunctionData,
  fallback,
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
import { explorerTx, qieMainnet } from "../../adapters/qie/chain";
import { keeperRpcUrls } from "./rpc";
import {
  NO_PLEDGE_DROP_AFTER,
  backoffSeconds,
  decide,
  isAllowedAction,
  isDue,
  parseLock,
  parseState,
  parseWatchOnly,
  pendingBlocksSend,
  resolveMode,
  type Action,
  type KeeperState,
  type Snapshot,
} from "./decide";

const HERE = dirname(fileURLToPath(import.meta.url));
const LOG_WINDOW = 8_999n; // the RPC caps eth_getLogs at 10,000 blocks
const LOW_GAS = parseEther("0.005");
/** Every watch-list scan re-reads this many blocks below the saved height, so a Pledged log moved by a short reorg is not missed (stress ST-KEEP-1). */
const REORG_OVERLAP = 64n;
const pledgedEvent = getAbiItem({ abi: kinVaultAbi, name: "Pledged" });

interface Config {
  rpcUrls: string[];
  vault: Address;
  pollSec: number;
  deployBlock: bigint;
  logFile: string;
  stateFile: string;
  lockFile: string;
  receiptTimeoutMs: number;
  backoffBaseSec: number;
  once: boolean;
  dryRun: boolean;
  watchOnly: string[] | null;
}

type State = KeeperState;

interface PendingTx {
  hash: Hex;
  sentAt: number;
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
  pending: Map<string, PendingTx>;
  noPledgeReads: Map<string, number>;
  lastReason: Map<string, string>;
}

let redactions: string[] = [];
let myLockToken = "";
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
    rpcUrls: keeperRpcUrls(env),
    vault,
    pollSec: Number(env.POLL_SECONDS ?? "60"),
    deployBlock: BigInt(env.DEPLOY_BLOCK ?? "0"),
    logFile: env.KEEPER_LOG_FILE ?? join(HERE, "keeper.log"),
    stateFile: env.KEEPER_STATE_FILE ?? join(HERE, "keeper-state.json"),
    lockFile: env.KEEPER_LOCK_FILE ?? join(HERE, ".keeper.lock"),
    receiptTimeoutMs: Number(env.KEEPER_RECEIPT_TIMEOUT_MS ?? "90000"),
    backoffBaseSec: Number(env.KEEPER_BACKOFF_BASE_SEC ?? "60"),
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

function processStart(pid: number): string {
  try {
    return execFileSync("ps", ["-o", "lstart=", "-p", String(pid)], { encoding: "utf8" }).trim();
  } catch {
    return "";
  }
}

function lockToken(): string {
  return `${process.pid}:${processStart(process.pid)}`;
}

function holderAlive(text: string): number {
  const { pid, start } = parseLock(text);
  if (pid === 0 || !pidAlive(pid)) return 0;
  return start === "" || processStart(pid) === start ? pid : 0;
}

/**
 * Takes a stale lock over by RENAMING it away (only one process can rename a given file) and re-creating it with
 * an exclusive create, never by unlink-then-create: two keepers that both judged the same lock stale used to both
 * delete and both start (stress ST-KEEP-3). A lock that changed between the read and the rename is put back.
 */
function takeOverStale(path: string, seen: string): void {
  const grave = `${path}.stale-${process.pid}`;
  try {
    renameSync(path, grave);
  } catch {
    throw new Error("the lock moved while this keeper was starting, not starting");
  }
  const moved = readFileSync(grave, "utf8");
  if (moved !== seen) {
    try { linkSync(grave, path); } finally { unlinkSync(grave); }
    throw new Error("another keeper took the lock while this one was starting, not starting");
  }
  unlinkSync(grave);
  writeFileSync(path, myLockToken, { flag: "wx" }); // throws if another keeper created it first
}

function acquireLock(path: string): void {
  myLockToken = lockToken();
  try {
    writeFileSync(path, myLockToken, { flag: "wx" });
    return;
  } catch {
    const seen = existsSync(path) ? readFileSync(path, "utf8") : "";
    const holder = holderAlive(seen);
    if (holder > 0) throw new Error(`another keeper instance is running (pid ${holder})`);
    takeOverStale(path, seen);
  }
}

/** True while the lock file still carries this process's token. A keeper that lost it stops before its next tick. */
function holdsLock(path: string): boolean {
  try {
    return readFileSync(path, "utf8") === myLockToken;
  } catch {
    return false;
  }
}

function releaseLock(path: string): void {
  if (holdsLock(path)) unlinkSync(path);
}

// ----------------------------------------------------------------------------- watch list
function freshState(cfg: Config): State {
  return { vault: cfg.vault.toLowerCase(), lastBlock: (cfg.deployBlock > 0n ? cfg.deployBlock - 1n : 0n).toString(), borrowers: [], lastOkRefreshAt: 0 };
}

function loadState(cfg: Config): State {
  if (!existsSync(cfg.stateFile)) return freshState(cfg);
  try {
    const state = parseState(JSON.parse(readFileSync(cfg.stateFile, "utf8")), cfg.vault);
    if (state) return state;
    log({ event: "STATE_INVALID", note: "state file malformed or for another vault, rescanning from the deploy block" });
  } catch {
    log({ event: "STATE_UNREADABLE", note: "state file unreadable, rescanning from the deploy block" });
  }
  return freshState(cfg);
}

function saveState(ctx: Ctx): void {
  const tmp = `${ctx.cfg.stateFile}.tmp`;
  writeFileSync(tmp, JSON.stringify(ctx.state));
  renameSync(tmp, ctx.cfg.stateFile);
}

async function refreshWatchlist(ctx: Ctx): Promise<void> {
  if (ctx.cfg.watchOnly) {
    ctx.state.borrowers = [...ctx.cfg.watchOnly];
    ctx.state.lastOkRefreshAt = Date.now();
    return;
  }
  const head = await ctx.pc.getBlockNumber();
  const first = ctx.cfg.deployBlock;
  let last = BigInt(ctx.state.lastBlock);
  if (last > head) {
    // a saved height above the chain head (a copied state file, a fork run, a deep reorg) would skip every new block forever
    log({ event: "STATE_AHEAD_OF_CHAIN", lastBlock: last, head, note: "rescanning from the deploy block" });
    last = first > 0n ? first - 1n : 0n;
  }
  let from = last + 1n > REORG_OVERLAP ? last + 1n - REORG_OVERLAP : 0n;
  if (from < first) from = first;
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
  ctx.state.lastOkRefreshAt = Date.now();
  saveState(ctx);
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
  await assertNoStuckNonce(ctx);
  const hash = await ctx.wc.sendTransaction({ account: ctx.account, chain: qieMainnet, to: ctx.cfg.vault, data });
  ctx.pending.set(`${borrower}:${action}`, { hash, sentAt: Date.now() }); // kept if the wait below times out
  const receipt = await ctx.pc.waitForTransactionReceipt({ hash, timeout: ctx.cfg.receiptTimeoutMs });
  ctx.pending.delete(`${borrower}:${action}`);
  if (receipt.status !== "success") throw new Error(`transaction ${hash} reverted`);
  const rescued = parseEventLogs({ abi: kinVaultAbi, logs: receipt.logs, eventName: "Rescued" })[0]?.args;
  log({ event: "SENT", action, borrower, tx: hash, url: explorerTx(hash), gasUsed: receipt.gasUsed, rescued });
}

/** A keeper transaction still pending (pending nonce above latest) blocks a new send, so a stuck low-fee transaction
 * cannot have a second press stacked behind it (stress ST-KEEP-2). The send is retried after the usual backoff. */
async function assertNoStuckNonce(ctx: Ctx): Promise<void> {
  const address = ctx.account.address;
  const [latest, pending] = await Promise.all([
    ctx.pc.getTransactionCount({ address, blockTag: "latest" }),
    ctx.pc.getTransactionCount({ address, blockTag: "pending" }),
  ]);
  if (pending > latest) throw new Error(`NONCE_BUSY: ${pending - latest} keeper transaction(s) still pending, not stacking another`);
}

function noteFailure(ctx: Ctx, key: string, err: unknown): void {
  const prev = ctx.retries.get(key)?.failures ?? 0;
  const failures = prev + 1;
  const wait = backoffSeconds(failures, ctx.cfg.backoffBaseSec);
  ctx.retries.set(key, { failures, nextAt: Math.floor(Date.now() / 1000) + wait });
  log({ event: "FAILED", key, failures, retryInSec: wait, error: shortError(err) });
}

// ----------------------------------------------------------------------------- one borrower, one pass
/** True when an earlier send for this key has no receipt yet, so a second send would double-press. */
async function awaitingEarlierSend(ctx: Ctx, key: string): Promise<boolean> {
  const sent = ctx.pending.get(key);
  if (!sent) return false;
  const receipt = await ctx.pc.getTransactionReceipt({ hash: sent.hash }).catch(() => null);
  if (pendingBlocksSend(receipt !== null, Date.now() - sent.sentAt)) {
    log({ event: "PENDING", key, tx: sent.hash, note: "earlier transaction has no receipt yet, not sending again" });
    return true;
  }
  ctx.pending.delete(key);
  return false;
}

function noteNoPledge(ctx: Ctx, borrower: Address, isNoPledge: boolean): void {
  const addr = borrower.toLowerCase();
  const reads = isNoPledge ? (ctx.noPledgeReads.get(addr) ?? 0) + 1 : 0;
  ctx.noPledgeReads.set(addr, reads);
  if (reads >= NO_PLEDGE_DROP_AFTER) ctx.state.borrowers = ctx.state.borrowers.filter((b) => b !== addr);
}

async function processBorrower(ctx: Ctx, borrower: Address): Promise<void> {
  const snap = await readSnapshot(ctx, borrower);
  const d = decide(snap);
  noteNoPledge(ctx, borrower, d.reason === "NO_PLEDGE");
  if (d.action === "none") {
    if (ctx.lastReason.get(borrower) !== d.reason) log({ event: "IDLE", borrower, reason: d.reason });
    ctx.lastReason.set(borrower, d.reason);
    return;
  }
  const key = `${borrower}:${d.action}`;
  if (!isDue(Math.floor(Date.now() / 1000), ctx.retries.get(key)?.nextAt)) return;
  if (await awaitingEarlierSend(ctx, key)) return;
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
  await checkGas(ctx).catch((err) => log({ event: "GAS_CHECK_ERROR", error: shortError(err) }));
  for (const b of [...ctx.state.borrowers]) {
    if (stopping) return;
    await processBorrower(ctx, b as Address).catch((err) => log({ event: "ERROR", borrower: b, error: shortError(err) }));
  }
  saveState(ctx);
}

// ----------------------------------------------------------------------------- main
async function sleepInterruptible(seconds: number): Promise<void> {
  for (let i = 0; i < seconds && !stopping; i++) await new Promise((r) => setTimeout(r, 1000));
}

function buildContext(cfg: Config, key: Hex): Ctx {
  const account = privateKeyToAccount(key);
  const transport = fallback(cfg.rpcUrls.map((url) => http(url, { timeout: 15_000, retryCount: 1 })));
  return {
    cfg,
    account,
    pc: createPublicClient({ chain: qieMainnet, transport }) as PublicClient,
    wc: createWalletClient({ chain: qieMainnet, transport, account }),
    state: loadState(cfg),
    retries: new Map(),
    pending: new Map(),
    noPledgeReads: new Map(),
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
  log({ event: "START", rpcNodes: cfg.rpcUrls.length, keeper: ctx.account.address, vault: cfg.vault, once: cfg.once, armed: !cfg.dryRun, watchOnly: cfg.watchOnly?.length ?? 0 });
  try {
    do {
      if (!holdsLock(cfg.lockFile)) {
        log({ event: "LOCK_LOST", note: "the lock file no longer carries this keeper's token, stopping before the next tick" });
        break;
      }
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
