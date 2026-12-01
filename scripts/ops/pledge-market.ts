// Ties a TEAM backer onto a REAL market borrower (not one of our wallets) so the demo shows the actual
// claim: a pledge repaying someone else's QIELend loan. Keys from .env.team, never printed.
import { createPublicClient, createWalletClient, http, parseAbi, type Address, type Hex } from "viem";
import { privateKeyToAccount } from "viem/accounts";
import { OFFICIAL, QIE_RPC_URL, explorerTx, qieMainnet } from "../../adapters/qie/chain";
const VAULT = "0xedf560be4cd840f4cf1b31f980567e9ee9d67873" as Address;
const BORROWER = "0x8cda928514d6f03a2f3b6d0c592bd45c92218300" as Address; // real market borrower, NOT TEAM
const AMOUNT = 50000n;
const erc20 = parseAbi(["function approve(address,uint256) returns (bool)","function balanceOf(address) view returns (uint256)","function allowance(address,address) view returns (uint256)"]);
const vaultAbi = parseAbi([
 "function pledgeQUSDC(address borrower, uint256 amount)",
 "function activate(address borrower)",
 "function previewRescue(address borrower) view returns (uint256 hf, uint256 debt, uint256 repaid, uint256 tip, bool allowed)",
]);
const client = createPublicClient({ chain: qieMainnet, transport: http(QIE_RPC_URL) });
function acct(n: string) { const k = process.env[n] as Hex|undefined; if (!k||!/^0x[0-9a-fA-F]{64}$/.test(k)) throw new Error(`${n} missing`); return privateKeyToAccount(k); }
async function send(a: ReturnType<typeof privateKeyToAccount>, to: Address, abi: never, fn: string, args: readonly unknown[], label: string) {
  await client.simulateContract({ address: to, abi, functionName: fn, args: args as never, account: a });
  const w = createWalletClient({ account: a, chain: qieMainnet, transport: http(QIE_RPC_URL) });
  const h = await w.writeContract({ address: to, abi, functionName: fn, args: args as never });
  const r = await client.waitForTransactionReceipt({ hash: h });
  console.log(`${label} ${r.status} ${explorerTx(h)}`);
  if (r.status !== "success") throw new Error(`${label} reverted`);
}
const backer = acct("TEAM_A_PRIVATE_KEY");
const caller = acct("TEAM_CALLER_PRIVATE_KEY");
const bal = await client.readContract({ address: OFFICIAL.QUSDC, abi: erc20, functionName: "balanceOf", args: [backer.address] });
console.log(`backer ${backer.address} holds ${Number(bal)/1e6} QUSDC`);
if (bal < AMOUNT) throw new Error("backer short of the minimum pledge");
const allow = await client.readContract({ address: OFFICIAL.QUSDC, abi: erc20, functionName: "allowance", args: [backer.address, VAULT] });
if (allow < AMOUNT) await send(backer, OFFICIAL.QUSDC, erc20 as never, "approve", [VAULT, AMOUNT], "approve");
await send(backer, VAULT, vaultAbi as never, "pledgeQUSDC", [BORROWER, AMOUNT], "pledgeQUSDC");
await send(caller, VAULT, vaultAbi as never, "activate", [BORROWER], "activate");
const p = await client.readContract({ address: VAULT, abi: vaultAbi, functionName: "previewRescue", args: [BORROWER] });
console.log(`previewRescue hf=${p[0]} debt=${p[1]} repaid=${p[2]} tip=${p[3]} allowed=${p[4]}`);
