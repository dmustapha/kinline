// File: web/test/errors.test.ts
import { readFile } from "node:fs/promises";
import { describe, expect, it } from "vitest";
import { encodeErrorResult } from "viem";
import { kinVaultAbi } from "@shared/kinvault-abi";
import { copyFor, explainError } from "../lib/errors";

describe("error copy", () => {
  it("has plain copy for every vault error a person can hit", () => {
    const names = ["NoDebt", "NotPending", "NotActive", "OverCap", "BelowMin", "WrongBacker", "Healthy", "Cooldown", "RepayFailed", "NotReleasable", "NotExpired", "FeedStaleUncorroborated", "BadFeed", "BadPool", "PoolDisagrees", "NoCollateral", "ZeroAmount", "TransferFailed", "Reentrant"];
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

  it("words Cooldown and Healthy differently, in the order the chain checks them (PD-6)", () => {
    const cooldown = copyFor("Cooldown", []);
    const healthy = copyFor("Healthy", [1_500_000_000_000_000_000n]);
    expect(cooldown.body).toBe("A rescue just happened. Try again in about an hour.");
    expect(healthy.body).toContain("healthy");
    expect(cooldown.body).not.toBe(healthy.body);
    const decoded = explainError({ message: "execution reverted", data: encodeErrorResult({ abi: kinVaultAbi, errorName: "Cooldown" }) });
    expect(decoded.name).toBe("Cooldown");
  });

  it("explains PoolDisagrees by name when the revert text carries it (PD-9)", () => {
    const e = explainError(new Error("execution reverted: PoolDisagrees()"));
    expect(e.name).toBe("PoolDisagrees");
    expect(e.body).toContain("Nothing was taken");
  });

  it("puts wallet problems in words, never an object", () => {
    expect(explainError({ code: -32002, message: "Request already pending" }).name).toBe("RequestPending");
    expect(explainError({ code: "WRONG_CHAIN", message: "x" }).body).toContain("QIE Mainnet");
    expect(explainError({ code: -32601, message: "The method wallet_addEthereumChain does not exist" }).name).toBe("AddChainUnsupported");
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

describe("rescue rehearsal caller", () => {
  it("never rehearses as the zero address", async () => {
    // rescue() pays its tip to msg.sender, so an eth_call with no caller reverts TransferFailed (0x90b8ec18)
    // and the loan page told every visitor without a wallet "the chain refuses a rescue right now", while a
    // real press would have succeeded. Verified on mainnet at block 12288442: from 0x..dEaD and from
    // 0x1111..1111 both return repaid 37936, tip 1896; only the zero address reverts.
    const src = await readFile(new URL("../components/useRescueState.ts", import.meta.url), "utf8");
    expect(src).toMatch(/REHEARSAL_CALLER/);
    expect(src).not.toMatch(/account:\s*from\s*\?\?\s*undefined/);
    expect(src).toMatch(/account:\s*from\s*\?\?\s*REHEARSAL_CALLER/);
  });
});
