// File: scripts/ops/pledge-activate.ts
// Ties a backer onto the armed near-line loan: approve, pledgeQUSDC, then the permissionless activate.
// Dami approved the spend ("lets do the armed position"); F151's fix line is "seed:execute plus pledge and activate".
// Keys come from the gitignored .env.team and are never printed. Every step dry-runs with eth_call before it sends.
//   npx tsx --env-file-if-exists=.env.team scripts/ops/pledge-activate.ts --execute
import { createPublicClient, createWalletClient, http, parseAbi, type Address, type Hex } from "viem";
import { privateKeyToAccount } from "viem/accounts";
import { OFFICIAL, QIE_RPC_URL, explorerTx, qieMainnet } from "../../adapters/qie/chain";

const VAULT = "0xedf560be4cd840f4cf1b31f980567e9ee9d67873" as Address;
const BORROWER = "0x85dc8944ED69055938B61a5b6478045Dffca47dF" as Address;
const AMOUNT = 50000n; // 0.05 QUSDC, the contract minimum

const erc20 = parseAbi(["function approve(address,uint256) returns (bool)", "function balanceOf(address) view returns (uint256)", "function allowance(address,address) view returns (uint256)"]);
const vaultAbi = parseAbi([
  "function pledgeQUSDC(address borrower, uint256 amount)",
  "function activate(address borrower)",
  "function previewRescue(address borrower) view returns (uint256 hf, uint256 debt, uint256 repaid, uint256 tip, bool allowed)",
]);

const client = createPublicClient({ chain: qieMainnet, transport: http(process.env.QIE_RPC_URL ?? QIE_RPC_URL) });

function acct(name: string) {
  const k = process.env[name] as Hex | undefined;
  if (!k || !/^0x[0-9a-fA-F]{64}$/.test(k)) throw new Error(`${name} missing or malformed in .env.team`);
  return privateKeyToAccount(k);
}

async function send(account: ReturnType<typeof privateKeyToAccount>, to: Address, abi: typeof vaultAbi | typeof erc20, functionName: string, args: readonly unknown[], label: string) {
  await client.simulateContract({ address: to, abi: abi as never, functionName, args: args as never, account }); // reverts here rather than on chain
  const wallet = createWalletClient({ account, chain: qieMainnet, transport: http(process.env.QIE_RPC_URL ?? QIE_RPC_URL) });
  const hash = await wallet.writeContract({ address: to, abi: abi as never, functionName, args: args as never });
  const r = await client.waitForTransactionReceipt({ hash });
  console.log(`${label} ${r.status} ${explorerTx(hash)}`);
  if (r.status !== "success") throw new Error(`${label} reverted`);
}

async function main() {
  const backer = acct("TEAM_R2_PRIVATE_KEY");   // TEAM RELATIVE-QIE, holds the QUSDC
  const caller = acct("TEAM_CALLER_PRIVATE_KEY");
  const bal = await client.readContract({ address: OFFICIAL.QUSDC, abi: erc20, functionName: "balanceOf", args: [backer.address] });
  console.log(`backer ${backer.address} holds ${Number(bal) / 1e6} QUSDC, pledging ${Number(AMOUNT) / 1e6}`);
  if (bal < AMOUNT) throw new Error("backer holds less QUSDC than the minimum pledge");
  if (!process.argv.includes("--execute")) { console.log("plan only: pass --execute to send"); return; }

  const allowance = await client.readContract({ address: OFFICIAL.QUSDC, abi: erc20, functionName: "allowance", args: [backer.address, VAULT] });
  if (allowance < AMOUNT) await send(backer, OFFICIAL.QUSDC, erc20, "approve", [VAULT, AMOUNT], "approve");
  await send(backer, VAULT, vaultAbi, "pledgeQUSDC", [BORROWER, AMOUNT], "pledgeQUSDC");
  await send(caller, VAULT, vaultAbi, "activate", [BORROWER], "activate");

  const p = await client.readContract({ address: VAULT, abi: vaultAbi, functionName: "previewRescue", args: [BORROWER] });
  console.log(`previewRescue hf=${p[0]} debt=${p[1]} repaid=${p[2]} tip=${p[3]} allowed=${p[4]}`);
}
main().catch((e) => { console.error(`pledge-activate failed: ${(e as Error).message.split("\n")[0]}`); process.exit(1); });
