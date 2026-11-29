// File: scripts/verify-claims.ts
// Recomputes every headline number from chain state (RPC at one pinned block plus Blockscout logs to that block)
// and writes evidence/claims.json for the clean-room diff. Read-only: no key, no transaction.
// Exit code 1 if any check fails. Vault checks use KIN_VAULT_ADDRESS, else deployments/mainnet.json; they are SKIPPED, and recorded as skipped, only when neither exists.
//
// Run: pnpm verify-claims          (optional env: KIN_VAULT_ADDRESS, QIE_RPC_URL)
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { createPublicClient, formatUnits, getAbiItem, http, toEventSelector, type Address } from "viem";
import { comptrollerAbi, feedAbi, kinVaultAbi, pairAbi, qTokenAbi } from "../shared/kinvault-abi";
import { OFFICIAL, QIE_RPC_URL, qieMainnet } from "../adapters/qie/chain";
import { getLogs, wordAsAddress } from "../adapters/qie/blockscout";
import { resolveVaultAddress } from "./vault-address";

const HERE = dirname(fileURLToPath(import.meta.url));
const OUT = join(HERE, "..", "evidence", "claims.json");
const rpc = process.env.QIE_RPC_URL ?? QIE_RPC_URL;

interface Claim {
  id: string;
  label: string;
  value: string;
  unit: string;
  source: "rpc" | "blockscout";
  recompute: string;
}

interface Check {
  id: string;
  pass: boolean;
  detail: string;
}

const client = createPublicClient({ chain: qieMainnet, transport: http(rpc) });

function cast(call: string, to: string, extra = ""): string {
  return `cast call ${to} "${call}" ${extra} --rpc-url ${QIE_RPC_URL}`.replace(/\s+/g, " ").trim();
}

async function marketClaims(block: bigint, blockTime: bigint): Promise<Claim[]> {
  const at = { blockNumber: block } as const;
  const [round, reserves, cash, market] = await Promise.all([
    client.readContract({ address: OFFICIAL.FEED_QIE_USD, abi: feedAbi, functionName: "latestRoundData", ...at }),
    client.readContract({ address: OFFICIAL.PAIR_WQIE_QUSDC, abi: pairAbi, functionName: "getReserves", ...at }),
    client.readContract({ address: OFFICIAL.qQUSDC, abi: qTokenAbi, functionName: "getCash", ...at }),
    client.readContract({ address: OFFICIAL.COMPTROLLER, abi: comptrollerAbi, functionName: "markets", args: [OFFICIAL.qWQIE], ...at }),
  ]);
  const feedPrice = round[1] * 10n ** 10n;
  const poolPrice = (reserves[1] * 10n ** 30n) / reserves[0]; // token0 is WQIE, token1 is QUSDC (6 decimals)
  const hi = feedPrice > poolPrice ? feedPrice : poolPrice;
  const lo = feedPrice > poolPrice ? poolPrice : feedPrice;
  return [
    { id: "feed-age", label: "QIE/USD feed age", value: String(blockTime - round[3]), unit: "seconds", source: "rpc", recompute: cast("latestRoundData()(uint80,int256,uint256,uint256,uint80)", OFFICIAL.FEED_QIE_USD) },
    { id: "feed-price", label: "QIE/USD feed price", value: formatUnits(feedPrice, 18), unit: "USD", source: "rpc", recompute: cast("latestRoundData()(uint80,int256,uint256,uint256,uint80)", OFFICIAL.FEED_QIE_USD) },
    { id: "pool-price", label: "WQIE/QUSDC pool spot price", value: formatUnits(poolPrice, 18), unit: "USD", source: "rpc", recompute: cast("getReserves()(uint112,uint112,uint32)", OFFICIAL.PAIR_WQIE_QUSDC) },
    { id: "feed-pool-gap", label: "feed to pool gap", value: String(((hi - lo) * 10_000n) / hi), unit: "bps", source: "rpc", recompute: "derived from feed-price and pool-price" },
    { id: "qusdc-cash", label: "qQUSDC cash", value: formatUnits(cash, 6), unit: "QUSDC", source: "rpc", recompute: cast("getCash()(uint256)", OFFICIAL.qQUSDC) },
    { id: "qwqie-cf", label: "qWQIE collateral factor", value: formatUnits(market[1], 18), unit: "ratio", source: "rpc", recompute: cast("markets(address)(bool,uint256)", OFFICIAL.COMPTROLLER, OFFICIAL.qWQIE) },
  ];
}

async function censusClaims(block: bigint): Promise<Claim[]> {
  const topic = (name: "Borrow" | "RepayBorrow" | "LiquidateBorrow") => toEventSelector(getAbiItem({ abi: qTokenAbi, name }));
  const params = (name: "Borrow" | "RepayBorrow" | "LiquidateBorrow") => ({ address: OFFICIAL.qQUSDC, topic0: topic(name), toBlock: Number(block) });
  const [borrows, repays, liquidations] = await Promise.all([getLogs(params("Borrow")), getLogs(params("RepayBorrow")), getLogs(params("LiquidateBorrow"))]);
  const ever = [...new Set(borrows.map((l) => wordAsAddress(l.data, 0)))];
  const live = await countLiveDebt(ever, block);
  const thirdParty = repays.filter((l) => wordAsAddress(l.data, 0) !== wordAsAddress(l.data, 1)).length;
  const how = "Blockscout module=logs getLogs on qQUSDC, topic0 of the event, toBlock pinned";
  return [
    { id: "borrowers-ever", label: "distinct qQUSDC borrowers ever", value: String(ever.length), unit: "addresses", source: "blockscout", recompute: how },
    { id: "borrowers-live", label: "addresses holding live qQUSDC debt", value: String(live), unit: "addresses", source: "rpc", recompute: "borrowBalanceStored(address) for each distinct borrower" },
    { id: "liquidations-ever", label: "LiquidateBorrow events ever", value: String(liquidations.length), unit: "events", source: "blockscout", recompute: how },
    { id: "repays-total", label: "RepayBorrow events ever", value: String(repays.length), unit: "events", source: "blockscout", recompute: how },
    { id: "repays-third-party", label: "RepayBorrow events where payer differs from borrower", value: String(thirdParty), unit: "events", source: "blockscout", recompute: how },
  ];
}

async function countLiveDebt(borrowers: string[], block: bigint): Promise<number> {
  const debts = await Promise.all(
    borrowers.map((b) => client.readContract({ address: OFFICIAL.qQUSDC, abi: qTokenAbi, functionName: "borrowBalanceStored", args: [b as Address], blockNumber: block })),
  );
  return debts.filter((d) => d > 0n).length;
}

async function vaultChecks(vault: Address, block: bigint): Promise<Check[]> {
  const code = await client.getCode({ address: vault, blockNumber: block });
  const read = (name: "tipBps" | "triggerHf" | "targetHf" | "cooldown" | "maxFeedAge" | "bandBps" | "slippageBps" | "baseCap" | "capStep" | "minPledge") =>
    client.readContract({ address: vault, abi: kinVaultAbi, functionName: name, blockNumber: block });
  const [tip, trig, targ, cool, age, band, slip, base, step, min] = await Promise.all(
    ["tipBps", "triggerHf", "targetHf", "cooldown", "maxFeedAge", "bandBps", "slippageBps", "baseCap", "capStep", "minPledge"].map((n) => read(n as Parameters<typeof read>[0])),
  );
  const same = tip === 500n && trig === 1_250_000_000_000_000_000n && targ === 1_500_000_000_000_000_000n && cool === 3600n && age === 86_400n && slip === 200n && base === 500_000n && step === 500_000n && min === 50_000n;
  return [
    { id: "vault-code", pass: code !== undefined && code !== "0x", detail: `runtime code present at ${vault}` },
    { id: "vault-params", pass: same && (band === 500n || band === 1000n), detail: `tip ${tip}, trigger ${trig}, target ${targ}, cooldown ${cool}, maxFeedAge ${age}, band ${band}, slippage ${slip}, baseCap ${base}, capStep ${step}, minPledge ${min}` },
  ];
}

async function main(): Promise<void> {
  const block = await client.getBlockNumber();
  const blockTime = (await client.getBlock({ blockNumber: block })).timestamp;
  const claims = [...(await marketClaims(block, blockTime)), ...(await censusClaims(block))];
  const vault = resolveVaultAddress(process.env.KIN_VAULT_ADDRESS, join(HERE, "..", "deployments", "mainnet.json"));
  const checks: Check[] = [];
  const skipped: string[] = [];
  if (vault) checks.push(...(await vaultChecks(vault, block)));
  else skipped.push("vault-code", "vault-params: no KIN_VAULT_ADDRESS and no readable deployments/mainnet.json");
  mkdirSync(dirname(OUT), { recursive: true });
  writeFileSync(OUT, `${JSON.stringify({ schema: "kinline.claims.v1", chainId: 1990, block: block.toString(), blockTimestamp: blockTime.toString(), claims, checks, skipped }, null, 2)}\n`);
  for (const c of claims) console.log(`${c.id.padEnd(20)} ${c.value} ${c.unit}`);
  for (const k of checks) console.log(`${k.pass ? "PASS" : "FAIL"} ${k.id}: ${k.detail}`);
  for (const s of skipped) console.log(`SKIPPED ${s}`);
  if (checks.some((k) => !k.pass)) process.exit(1);
}

main().catch((err) => {
  console.error(`verify-claims failed: ${(err as Error).message}`);
  process.exit(1);
});
