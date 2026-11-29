// File: web/lib/proof.ts
// The mainnet transaction record for /proof, read from the committed evidence/proof-txs.json. Labels are plain words;
// every hash links to the explorer. Call records (refusals, dry run) carry no hash and are shown as the call and its output.
import proofFile from "../../evidence/proof-txs.json";

interface ProofRecord {
  label: string;
  tx?: string | null;
  block?: number;
  call?: string;
  output?: unknown;
  note?: string;
}

export interface ProofRow { label: string; what: string; tx: string; block: number | null }
export interface CallRow { label: string; what: string; block: number | null; call: string; output: string }

const WHAT: Record<string, string> = {
  "fund-TEAM_A": "Team funds borrower TEAM A",
  "fund-TEAM_B": "Team funds borrower TEAM B",
  "fund-TEAM_R1": "Team funds backer TEAM R1 (QUSDC)",
  "fund-TEAM_R2": "Team funds backer TEAM R2 (QIE)",
  "fund-TEAM_CALLER": "Team funds the stranger-role caller",
  "seed-wrap": "TEAM A wraps QIE", "seed-approve": "TEAM A approves the market", "seed-supply": "TEAM A supplies collateral",
  "seed-enter": "TEAM A enters the market", "seed-borrow": "TEAM A borrows QUSDC (the near-line position)",
  "r1-funded-qusdc": "Backer TEAM R1 receives QUSDC", "pledge-qusdc": "TEAM R1 pledges QUSDC to TEAM A", activate: "Pledge activates against the live debt",
  "b-borrow": "TEAM B borrows QUSDC", "pledge-qie": "TEAM R2 pledges QIE to TEAM B", "activate-b": "TEAM B pledge activates",
  rescue: "THE RESCUE: a stranger-role caller presses Rescue and the vault repays part of TEAM A's loan",
  "b-swap-dust": "TEAM B swaps to QUSDC", "b-approve": "TEAM B approves the repay", "b-repay-full": "TEAM B repays the loan in full", "release-b": "Pledge to TEAM B released to the backer",
  "a-swap-qusdc": "TEAM A swaps to QUSDC", "a-approve": "TEAM A approves the repay", "a-repay-full": "TEAM A repays the loan in full",
  release: "Pledge to TEAM A released to the backer", "a-redeem": "TEAM A redeems collateral", "a-unwrap": "TEAM A unwraps QIE",
  "b-redeem": "TEAM B redeems collateral", "b-unwrap": "TEAM B unwraps QIE",
};

const records = proofFile as ProofRecord[];

export const PROOF_TXS: ProofRow[] = records
  .filter((r): r is ProofRecord & { tx: string } => typeof r.tx === "string")
  .map((r) => ({ label: r.label, what: WHAT[r.label] ?? r.label, tx: r.tx, block: r.block ?? null }));

export const PROOF_CALLS: CallRow[] = records
  .filter((r) => r.tx === null && r.call)
  .map((r) => ({ label: r.label, what: r.label.startsWith("refusal") ? "Refused press (read-only call, reverts)" : "Dry run (read-only call)", block: r.block ?? null, call: r.call ?? "", output: typeof r.output === "string" ? r.output : JSON.stringify(r.output) }));

export const RESCUE_TX: string = PROOF_TXS.find((r) => r.label === "rescue")?.tx ?? "";
