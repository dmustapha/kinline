// File: web/test/debug-p6-rule-constants.live.test.ts
// F-18: the static rule numbers in copy (config.ts) equal the deployed vault's immutables. Read-only.
// Run: RUN_LIVE=1 pnpm --filter @kinline/web exec vitest run debug-p6-rule-constants   (skipped otherwise)
import { describe, expect, it } from "vitest";
import { MIN_PLEDGE_QUSDC, TARGET_HF, TRIGGER_HF } from "../lib/config";
import { readParams } from "../lib/vault";

const live = process.env.RUN_LIVE === "1" ? describe : describe.skip;

live("copy constants match the vault", () => {
  it("trigger, target, cooldown and minimum pledge", async () => {
    const p = await readParams();
    expect(Number(p.triggerHf) / 1e18).toBe(TRIGGER_HF);
    expect(Number(p.targetHf) / 1e18).toBe(TARGET_HF);
    expect(p.cooldown).toBe(3600n);
    expect(Number(p.minPledge) / 1e6).toBe(Number(MIN_PLEDGE_QUSDC));
  });
});
