// File: web/test/errors.test.ts
import { describe, expect, it } from "vitest";
import { encodeErrorResult } from "viem";
import { kinVaultAbi } from "@shared/kinvault-abi";
import { copyFor, explainError } from "../lib/errors";

describe("error copy", () => {
  it("has plain copy for every vault error a person can hit", () => {
    const names = ["NoDebt", "NotPending", "NotActive", "OverCap", "BelowMin", "WrongBacker", "Healthy", "Cooldown", "RepayFailed", "NotReleasable", "NotExpired", "FeedStaleUncorroborated", "BadFeed", "BadPool", "NoCollateral", "ZeroAmount", "TransferFailed", "Reentrant"];
    for (const n of names) {
      const c = copyFor(n, [1_250_000_000_000_000_000n]);
      expect(c.body.length).toBeGreaterThan(10);
      expect(c.body).not.toMatch(/revert|0x|selector/i);
    }
  });

  it("uses the exact new BadPool copy and moves the NotBorrower text onto NotPending", () => {
    expect(copyFor("BadPool", undefined).body).toBe("The market has no price right now. Nothing was spent.");
    expect(copyFor("NotPending", undefined).body).toBe("Nothing is waiting to be activated for this address.");
  });

  it("decodes revert data into the right sentence", () => {
    const data = encodeErrorResult({ abi: kinVaultAbi, errorName: "Healthy", args: [1_500_000_000_000_000_000n] });
    const e = explainError({ message: "execution reverted", data });
    expect(e.name).toBe("Healthy");
    expect(e.body).toContain("1.5");
    expect(e.body).toContain("below 1.25");
  });

  it("recognises a user rejection and the router floor", () => {
    expect(explainError({ code: 4001, message: "User rejected the request." }).name).toBe("UserRejected");
    expect(explainError(new Error("QiedexRouter: INSUFFICIENT_OUTPUT_AMOUNT")).body).toBe("The market price moved. The swap was refused and nothing was taken.");
  });

  it("falls back to a safe sentence for unknown failures", () => {
    const e = explainError(new Error("boom"));
    expect(e.body).toContain("Nothing was spent");
  });
});
