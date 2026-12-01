// File: scripts/ops/make-stranger.ts
// Mints a brand-new keypair with no history and funds it with gas dust from the deployer, so the
// cold-stranger hero drill (livetest coldStranger FAIL-BLOCKER, toClear) can be run for real on the
// live URL. The stranger has no relationship to the vault, the loan or the backer.
import { createPublicClient, createWalletClient, http, parseEther, formatEther, type Hex } from "viem";
import { privateKeyToAccount, generatePrivateKey } from "viem/accounts";
import { writeFileSync, existsSync, readFileSync } from "node:fs";
import { QIE_RPC_URL, explorerTx, qieMainnet } from "../../adapters/qie/chain";

const GAS = parseEther("0.02");
const FILE = new URL("../../.stranger.json", import.meta.url).pathname;
const client = createPublicClient({ chain: qieMainnet, transport: http(QIE_RPC_URL) });

const key: Hex = existsSync(FILE) ? JSON.parse(readFileSync(FILE, "utf8")).key : generatePrivateKey();
const stranger = privateKeyToAccount(key);
if (!existsSync(FILE)) writeFileSync(FILE, JSON.stringify({ key, address: stranger.address }, null, 2), { mode: 0o600 });
console.log("stranger address", stranger.address);

const bal = await client.getBalance({ address: stranger.address });
console.log("stranger balance", formatEther(bal), "QIE");
if (bal >= parseEther("0.01")) { console.log("already funded, nothing to send"); process.exit(0); }

const dk = process.env.DEPLOYER_PRIVATE_KEY as Hex | undefined;
if (!dk || !/^0x[0-9a-fA-F]{64}$/.test(dk)) throw new Error("DEPLOYER_PRIVATE_KEY missing");
const deployer = privateKeyToAccount(dk);
const wallet = createWalletClient({ account: deployer, chain: qieMainnet, transport: http(QIE_RPC_URL) });
const hash = await wallet.sendTransaction({ to: stranger.address, value: GAS });
const r = await client.waitForTransactionReceipt({ hash });
console.log("funded", r.status, explorerTx(hash));
console.log("stranger balance now", formatEther(await client.getBalance({ address: stranger.address })), "QIE");
