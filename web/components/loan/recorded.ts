// File: web/components/loan/recorded.ts
// The three recorded frames ("Every state this page can show"), built only from committed evidence of our own TEAM loan:
// evidence/proof-txs.json (the dry run, the two refusals, the release) and evidence/census.json (the rescue and the
// release amounts read from chain logs). Nothing is typed in by hand; if a record is missing, its frame is not drawn.
import censusFile from "../../../evidence/census.json";
import { copyFor } from "@/lib/errors";
import { formatUsdc } from "@/lib/format";
import { PROOF_CALLS, PROOF_TXS } from "@/lib/proof";
import { teamAddressFor } from "@/lib/team";

export const RECORDED_LABEL = "Recorded from our own TEAM loan at the blocks shown";

interface Row { borrower: string; repaid?: string; tip?: string; amount?: string; tx: string; block: number }

export interface RecordedSet {
  armed: { block: number; hf: number; repaid: string; tip: string; pledge: string };
  refused: { cooldownBlock: number; healthyBlock: number; left: string; hfAfter: number; cooldownText: string; healthyText: string };
  released: { block: number; home: string; tx: string };
}

const same = (a: string, b: string) => a.toLowerCase() === b.toLowerCase();

function outputOf(label: string): Record<string, unknown> | null {
  const call = PROOF_CALLS.find((c) => c.label === label);
  try { return call ? (JSON.parse(call.output) as Record<string, unknown>) : null; } catch { return null; }
}

/** Null when any piece is missing, so the page never draws a frame it cannot source. */
export function recordedSet(): RecordedSet | null {
  const near = teamAddressFor("BORROWER-NEAR-LINE");
  const census = censusFile as { rescues?: Row[]; releases?: Row[] };
  const rescue = census.rescues?.find((r) => near && same(r.borrower, near));
  const release = census.releases?.find((r) => near && same(r.borrower, near));
  const dry = outputOf("dry-run-1") as { previewA?: { hf: string; repaid: number; tip: number } } | null;
  const healthy = outputOf("refusal-healthy") as { preview?: { hf: string } } | null;
  const dryCall = PROOF_CALLS.find((c) => c.label === "dry-run-1");
  const cooldown = PROOF_CALLS.find((c) => c.label === "refusal-cooldown");
  const healthyCall = PROOF_CALLS.find((c) => c.label === "refusal-healthy");
  const releaseTx = PROOF_TXS.find((t) => t.label === "release");
  if (!rescue || !release || !dry?.previewA || !healthy?.preview || !dryCall?.block || !cooldown?.block || !healthyCall?.block || !releaseTx) return null;
  const repaid = BigInt(rescue.repaid ?? "0");
  const tip = BigInt(rescue.tip ?? "0");
  const home = BigInt(release.amount ?? "0");
  return {
    armed: { block: dryCall.block, hf: Number(dry.previewA.hf) / 1e18, repaid: formatUsdc(repaid, 6), tip: formatUsdc(tip, 6), pledge: formatUsdc(repaid + tip + home, 6) },
    refused: { cooldownBlock: cooldown.block, healthyBlock: healthyCall.block, left: formatUsdc(home, 6), hfAfter: Number(healthy.preview.hf) / 1e18,
      cooldownText: copyFor("Cooldown", undefined).body, healthyText: copyFor("Healthy", [BigInt(healthy.preview.hf)]).body },
    released: { block: release.block, home: formatUsdc(home, 6), tx: release.tx },
  };
}
