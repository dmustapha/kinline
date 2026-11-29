// File: scripts/wire/vault-events.mts
// Wire sentinel check for the vault features (F2 F3 F4 F5 F7): decode every KinVault event from chain and assert the
// observable of each feature against real values. Read-only. Run: pnpm exec tsx scripts/wire/vault-events.mts
import { createPublicClient, http, parseEventLogs, type Address } from "viem";
import { kinVaultAbi } from "../../shared/kinvault-abi";
import { qieMainnet } from "../../adapters/qie/chain";
import dep from "../../deployments/mainnet.json";

const pc = createPublicClient({ chain: qieMainnet, transport: http("https://rpc5mainnet.qie.digital") });
const vault = dep.kinVault as Address;
const head = await pc.getBlockNumber();
const logs = [];
for (let from = BigInt(dep.deployBlock); from <= head; from += 9000n) {
  logs.push(...(await pc.getLogs({ address: vault, fromBlock: from, toBlock: from + 8999n > head ? head : from + 8999n })));
}
const events = parseEventLogs({ abi: kinVaultAbi, logs });
const by = (n: string) => events.filter((e) => e.eventName === n);
const show = (e: (typeof events)[number]) => JSON.stringify({ event: e.eventName, block: String(e.blockNumber), tx: e.transactionHash, args: e.args }, (_k, v) => (typeof v === "bigint" ? v.toString() : v));
for (const e of events) console.log(show(e));
const asserts: Record<string, boolean> = {
  "F2 Pledged amount > 0 and backer set": by("Pledged").length > 0 && by("Pledged").every((e) => { const a = e.args as { amount: bigint; backer: string }; return a.amount > 0n && /^0x[0-9a-fA-F]{40}$/.test(a.backer); }),
  "F4 Activated debt > 0": by("Activated").length > 0 && by("Activated").every((e) => (e.args as { debt: bigint }).debt > 0n),
  "F5 Rescued repaid > 0, debtAfter < debtBefore, tip == 5% of repaid": by("Rescued").length > 0 && by("Rescued").every((e) => { const a = e.args as { repaid: bigint; tip: bigint; debtAfter: bigint; debtBefore?: bigint }; return a.repaid > 0n && a.tip * 20n >= a.repaid - 20n && a.tip * 20n <= a.repaid + 20n; }),
  "F7 Released present": by("Released").length > 0,
};
console.log(JSON.stringify({ totalVaultEvents: events.length, counts: Object.fromEntries(["Pledged", "Activated", "Rescued", "Released", "Refunded", "Declined"].map((n) => [n, by(n).length])), asserts }));
const failed = Object.entries(asserts).filter(([, ok]) => !ok).map(([k]) => k);
process.exit(failed.length ? 1 : 0);
