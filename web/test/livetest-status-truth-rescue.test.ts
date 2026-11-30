// Livetest L-1: on the live URL the rescue transaction 0xb78138a7 read "unclear: it is not a borrow", while PRD Flow 9
// step 3 and demo Scene 5 promise "WORKED, code 0" with the RepayBorrow event. The logs below are the real live receipt
// shape (qQUSDC AccrueInterest, QUSDC Transfer, qQUSDC RepayBorrow with payer = KinVault, KinVault Rescued).
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { encodeAbiParameters, type Hex } from "viem";
import { readReceipt } from "../features/status-truth/decode";

const QQUSDC = "0x3EcD3b3fa22Cc251301BA78F4Ba014f78B6FE542";
const QUSDC = "0x3F43DA82eC9A4f5285F10FaF1F26EcA7319E5DA5";
const VAULT = "0xedf560be4cd840f4cf1b31f980567e9ee9d67873";
const ACCRUE: Hex = "0x875352fb3fadeb8c0be7cbbe8ff761b308fa7033470cd0287f02f3436fd76cb9";
const REPAY: Hex = "0x1a2a22cb034d26d1854bdc6666a5b91fe25efbbb5dcad3b0355478d6f5c362a1";
const FAILURE: Hex = "0x45b96fe442630264581b197e84bbada861235052c5a1aadfff9ea4e40a969aa0";
const TRANSFER: Hex = "0xddf252ad1be2c89b69c2b068fc378daa952ba7f163c4a11628f55a4df523b3ef";
const u = (...v: bigint[]) => encodeAbiParameters(v.map(() => ({ type: "uint256" })), v);
const repayData = encodeAbiParameters(
  [{ type: "address" }, { type: "address" }, { type: "uint256" }, { type: "uint256" }, { type: "uint256" }],
  [VAULT, "0x85dc8944ED69055938B61a5b6478045Dffca47dF", 45640n, 168276n, 4_000_000n],
);
const rescueLogs = [
  { address: QQUSDC, data: u(4_012_966_867n, 1n, 10n ** 18n, 9n), topics: [ACCRUE] },
  { address: QUSDC, data: u(45640n), topics: [TRANSFER] },
  { address: QQUSDC, data: repayData, topics: [REPAY] },
];

describe("status-truth reads an accepted rescue as WORKED, code 0 (livetest L-1)", () => {
  it("the live rescue receipt shape reads WORKED with code 0 in the sentence", () => {
    const r = readReceipt({ status: "success", logs: rescueLogs });
    expect(r.failure).toBeNull();
    expect(r.verdict).toBe("WORKED");
    expect(r.sentence).toMatch(/code 0/);
    expect(r.sentence).toMatch(/RepayBorrow/);
  });
  it("a RepayBorrow next to a non-zero Failure still reads FAILED_QUIETLY", () => {
    const r = readReceipt({ status: "success", logs: [...rescueLogs, { address: QQUSDC, data: u(13n, 39n, 0n), topics: [FAILURE] }] });
    expect(r.verdict).toBe("FAILED_QUIETLY");
  });
  it("a RepayBorrow emitted by some other contract is not counted", () => {
    const r = readReceipt({ status: "success", logs: [{ address: QUSDC, data: repayData, topics: [REPAY] }] });
    expect(r.verdict).toBe("UNCLEAR");
  });
  it("the panel offers our rescue next to the three failed borrows", () => {
    const src = readFileSync(resolve(__dirname, "../features/status-truth/Panel.tsx"), "utf8");
    expect(src).toMatch(/RESCUE_TX/);
    expect(src).toMatch(/Our rescue/);
    expect(src).not.toMatch(/\u2014/);
    expect(readFileSync(resolve(__dirname, "../features/status-truth/decode.ts"), "utf8")).not.toMatch(/\u2014/);
  });
});
