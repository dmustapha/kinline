// File: web/test/wire-w4-failure-topic.test.ts
// Wire W-4: a SUCCESSFUL qQUSDC receipt (AccrueInterest + Borrow, or RepayBorrow) must not read as FAILED_QUIETLY.
// Root cause: viem decodeEventLog returns the only event of a one-event ABI without checking the topic.
// The logs below are the real shapes: RepayBorrow is the live rescue tx 0xb78138a7 (data words: payer, borrower, repay, ...).
import { describe, expect, it } from "vitest";
import { encodeAbiParameters, encodeEventTopics, type Hex } from "viem";
import { qTokenAbi } from "@shared/kinvault-abi";
import { readReceipt } from "../features/status-truth/decode";

const QQUSDC = "0x3EcD3b3fa22Cc251301BA78F4Ba014f78B6FE542";
const word = [{ type: "uint256" }] as const;
const four = (a: bigint, b: bigint, c: bigint, d: bigint) => encodeAbiParameters([...word, ...word, ...word, ...word], [a, b, c, d]);
// real topics on the live market
const ACCRUE: Hex = "0x875352fb3fadeb8c0be7cbbe8ff761b308fa7033470cd0287f02f3436fd76cb9";
const REPAY: Hex = "0x1a2a22cb034d26d1854bdc6666a5b91fe25efbbb5dcad3b0355478d6f5c362a1";

describe("status-truth does not misread good receipts (W-4)", () => {
  it("a successful rescue-style receipt (AccrueInterest + RepayBorrow) is not FAILED_QUIETLY", () => {
    const repayData = encodeAbiParameters([{ type: "address" }, { type: "address" }, ...word, ...word, ...word], ["0xedf560be4cd840f4cf1b31f980567e9ee9d67873", "0x85dc8944ED69055938B61a5b6478045Dffca47dF", 45640n, 167_000n, 4_000_000n]);
    const r = readReceipt({ status: "success", logs: [{ address: QQUSDC, data: four(4_012_966_867n, 1n, 1_000_000_000_000_000_000n, 9n), topics: [ACCRUE] }, { address: QQUSDC, data: repayData, topics: [REPAY] }] });
    expect(r.failure).toBeNull();
    expect(r.verdict).toBe("WORKED"); // livetest L-1: PRD Flow 9 step 3 promises WORKED, code 0 for a rescue
  });
  it("a successful borrow (AccrueInterest + Borrow) reads WORKED", () => {
    const topics = encodeEventTopics({ abi: qTokenAbi, eventName: "Borrow" }) as Hex[];
    const data = encodeAbiParameters([{ type: "address" }, ...word, ...word, ...word], ["0x85dc8944ED69055938B61a5b6478045Dffca47dF", 100_000n, 100_000n, 4_000_000n]);
    const r = readReceipt({ status: "success", logs: [{ address: QQUSDC, data: four(1n, 2n, 3n, 4n), topics: [ACCRUE] }, { address: QQUSDC, data, topics }] });
    expect(r.failure).toBeNull();
    expect(r.verdict).toBe("WORKED");
  });
});
