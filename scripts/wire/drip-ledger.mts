// File: scripts/wire/drip-ledger.mts
// Wire DH-2 proofs that need no chain write: (1) the on-chain ledger rebuild from the explorer, (2) ALREADY_DRIPPED via the
// REAL handler with the real ledger and a recipient balance of 0 (send() throws if ever called), (3) the cap clamp.
// Usage: pnpm exec tsx --tsconfig web/tsconfig.json scripts/wire/drip-ledger.mts <dustAddress> <recipient>
import { loadDripState } from "../../web/lib/dust-ledger";
import { dripConfigFromEnv, handleDrip } from "../../web/lib/dust-handler";

const [dust, recipient] = process.argv.slice(2) as [string, string];
const state = await loadDripState(dust);
console.log(JSON.stringify({ ledger: { totalWei: state.totalWei.toString(), recipients: Object.fromEntries(Object.entries(state.dripped).map(([a, w]) => [a, w.toString()])) } }));

let sends = 0;
const res = await handleDrip(
  {
    getBalance: async () => 0n, // pretend the recipient already spent its gas
    isContract: async () => false,
    loadState: () => loadDripState(dust), // the REAL on-chain ledger
    dustBalance: async () => 10n ** 18n,
    send: async () => { sends += 1; throw new Error("send must never be called"); },
    team: [],
    config: dripConfigFromEnv({}),
  },
  recipient,
);
console.log(JSON.stringify({ alreadyDrippedProbe: { status: res.status, reason: "reason" in res.body ? res.body.reason : "ok", sendsAttempted: sends } }));
console.log(JSON.stringify({ capClamp: { "DRIP_TOTAL_CAP_QIE=30": dripConfigFromEnv({ DRIP_TOTAL_CAP_QIE: "30" }).totalCapWei.toString(), "DRIP_TOTAL_CAP_QIE=0.10": dripConfigFromEnv({ DRIP_TOTAL_CAP_QIE: "0.10" }).totalCapWei.toString(), unset: dripConfigFromEnv({}).totalCapWei.toString() } }));
