// File: web/features/status-truth/status-truth.test.ts
import { describe, expect, it } from "vitest";
import { encodeAbiParameters, encodeEventTopics, type Hex } from "viem";
import { readFailure, repayCodeMeaning } from "../../lib/qielend-codes";
import { readReceipt } from "./decode";
import { extractStatus, parseSse } from "./mcp";
import { failureAbi } from "../../lib/abis";

const QQUSDC = "0x3EcD3b3fa22Cc251301BA78F4Ba014f78B6FE542";

function failureLog(error: bigint, info: bigint, detail: bigint) {
  const topics = encodeEventTopics({ abi: failureAbi, eventName: "Failure" }) as Hex[];
  const data = encodeAbiParameters([{ type: "uint256" }, { type: "uint256" }, { type: "uint256" }], [error, info, detail]);
  return { address: QQUSDC, data, topics };
}

describe("status-truth decoder", () => {
  it("reads the real failed-borrow triple (3, 14, 4)", () => {
    const f = readFailure(3, 14, 4);
    expect(f.errorName).toBe("COMPTROLLER_REJECTION");
    expect(f.infoName).toBe("BORROW_COMPTROLLER_REJECTION");
    expect(f.detailName).toBe("INSUFFICIENT_LIQUIDITY");
    expect(f.plain).toContain("No dollars were lent");
  });
  it("labels a mined receipt with a Failure event as failed quietly", () => {
    const r = readReceipt({ status: "success", logs: [failureLog(3n, 14n, 4n)] });
    expect(r.verdict).toBe("FAILED_QUIETLY");
    expect(r.failure?.error).toBe(3);
  });
  it("labels a reverted receipt and a clean receipt differently", () => {
    expect(readReceipt({ status: "reverted", logs: [] }).verdict).toBe("REVERTED");
    expect(readReceipt({ status: "success", logs: [] }).verdict).toBe("UNCLEAR");
  });
  it("ignores failure-shaped logs from other contracts", () => {
    const other = { ...failureLog(3n, 14n, 4n), address: "0x0000000000000000000000000000000000000001" };
    expect(readReceipt({ status: "success", logs: [other] }).failure).toBeNull();
  });
  it("meaning of repay codes", () => {
    expect(repayCodeMeaning(0)).toContain("accepted");
    expect(repayCodeMeaning(12)).toContain("approved");
    expect(repayCodeMeaning(13)).toContain("enough dollars");
    expect(repayCodeMeaning(9)).toContain("no debt");
  });
  it("parses the server-sent-events answer and extracts the status", () => {
    const body = 'event: message\ndata: {"result":{"content":[{"type":"text","text":"{\\"txStatus\\":\\"success\\"}"}]}}\n\n';
    expect(extractStatus(parseSse(body))).toBe("success");
    expect(() => parseSse("no data here")).toThrow();
  });
});
