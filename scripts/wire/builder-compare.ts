// File: scripts/wire/builder-compare.ts
// Wire DH-4: hit the LIVE QIELend unsigned-tx builder and compare each step byte for byte with the web app's own
// viem steps; then prove the allowlist (verifyBuilderSteps) rejects tampered copies of the live answer.
// Read-only. Run: pnpm exec tsx --tsconfig web/tsconfig.json scripts/wire/builder-compare.ts
import { privateKeyToAddress, generatePrivateKey } from "viem/accounts";
import { fetchSupplyAndBorrow } from "../../adapters/qie/qielend-api";
import { fallbackSteps, planBorrowSteps, verifyBuilderSteps } from "../../web/lib/engine/steps";
import teamFile from "../../team-wallets.json";

const wallets = (teamFile as { wallets: { role: string; address: string }[] }).wallets;
const fresh = privateKeyToAddress(generatePrivateKey());
const accounts: [string, `0x${string}`][] = [["fresh-disposable", fresh], ...wallets.filter((w) => ["BORROWER-NEAR-LINE", "BORROWER-LIVE"].includes(w.role)).map((w) => [w.role, w.address as `0x${string}`] as [string, `0x${string}`])];
const cases: [string, string][] = [["2", "0.1"], ["3", "0.15"]];
let verdicts = 0;

for (const [label, addr] of accounts) {
  for (const [qie, usd] of cases) {
    const plan = await fetchSupplyAndBorrow(addr, qie, usd);
    const ours = fallbackSteps(qie, usd);
    const checked = verifyBuilderSteps(plan.steps, ours);
    const detail = plan.steps.map((s) => {
      const o = ours.find((x) => x.id === (s.id === "enableCollateral" ? "enter" : s.id));
      return `${s.id}:${o ? (o.to.toLowerCase() === s.to.toLowerCase() && o.data.toLowerCase() === s.data.toLowerCase() && o.value === s.value ? "BYTE-EQUAL" : "DIFFERS") : "UNKNOWN-ID"}`;
    });
    const resolved = await planBorrowSteps(addr, qie, usd);
    console.log(JSON.stringify({ account: label, supplyQie: qie, borrowQusdc: usd, ready: plan.ready, blockers: plan.blockers.length, builderStepIds: plan.steps.map((s) => s.id), perStep: detail, allowlistAccepts: checked !== null, appSource: resolved.source }));
    verdicts += 1;
    if (label === "fresh-disposable" && qie === "2") {
      const live = plan.steps;
      const tamper = (name: string, mutate: (steps: typeof live) => typeof live) => {
        const out = verifyBuilderSteps(mutate(structuredClone(live)), ours);
        console.log(JSON.stringify({ tamper: name, rejected: out === null }));
      };
      const swap = (d: string) => d.slice(0, 34) + "00000000000000000000000000000000000000dead".slice(-30) + d.slice(64);
      tamper("approve spender replaced with attacker (same official target)", (s) => s.map((x) => (x.id === "approve" ? { ...x, data: (x.data.slice(0, 34) + "000000000000000000000000000000000000dEaD".slice(2).padStart(40, "0") + x.data.slice(74)) as `0x${string}` } : x)));
      tamper("borrow amount inflated 10x", (s) => s.map((x) => (x.id === "borrow" ? { ...x, data: (x.data.slice(0, -2) + "ff") as `0x${string}` } : x)));
      tamper("target swapped to non-official address", (s) => s.map((x) => (x.id === "supply" ? { ...x, to: "0x000000000000000000000000000000000000dEaD" as `0x${string}` } : x)));
      tamper("value of wrap raised", (s) => s.map((x) => (x.id === "wrap" ? { ...x, value: x.value * 2n } : x)));
      tamper("steps reordered", (s) => [...s].reverse());
      tamper("step repeated", (s) => [...s, s[0]!]);
      tamper("unknown id injected", (s) => [...s, { ...s[0]!, id: "drain" }]);
      void swap;
    }
  }
}
console.log(JSON.stringify({ comparisons: verdicts }));
