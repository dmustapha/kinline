// File: web/test/end-action.test.ts
import { describe, expect, it } from "vitest";
import { describeParams, endAction, type PledgeView } from "../lib/vault";

const NOW = 1_000;
const p = (o: Partial<PledgeView>): PledgeView => ({ backer: "0x0000000000000000000000000000000000000001", amount: 500_000n, expiry: NOW + 500, lastRescue: 0, active: false, ...o });

describe("end-of-pledge control (release reverts on a pending pledge)", () => {
  it("pending pledge shows plain text, never Release", () => expect(endAction(p({}), NOW, true)).toBe("wait"));
  it("active with debt shows nothing", () => expect(endAction(p({ active: true }), NOW, false)).toBe("none"));
  it("active with no debt shows Release", () => expect(endAction(p({ active: true }), NOW, true)).toBe("release"));
  it("expired pending pledge shows Refund", () => expect(endAction(p({ expiry: NOW - 1 }), NOW, true)).toBe("refund"));
  it("no pledge shows nothing", () => expect(endAction(p({ amount: 0n }), NOW, true)).toBe("none"));
});

describe("vault parameters are rendered from the chain reads", () => {
  it("formats the deployed values", () => {
    expect(describeParams({ triggerHf: 1_250_000_000_000_000_000n, targetHf: 1_500_000_000_000_000_000n, cooldown: 3600n, tipBps: 500n }))
      .toEqual({ trigger: "1.25", target: "1.5", cooldown: "1 hour", tip: "5 percent" });
  });
});
