// File: web/features/status-truth/live.test.ts
// Read-only live check of the status-truth decoder against the first real failed borrow. No key, no transaction.
// Run with RUN_LIVE=1 (skipped otherwise).
import { describe, expect, it } from "vitest";
import { publicClient } from "../../lib/chain";
import { FAILED_BORROWS } from "../../lib/config";
import { readReceipt } from "./decode";
import { mcpTxStatus } from "./mcp";

const live = process.env.RUN_LIVE === "1" ? describe : describe.skip;

live("status-truth live", () => {
  it("the first real failed borrow decodes as failed quietly", async () => {
    const r = await publicClient.getTransactionReceipt({ hash: FAILED_BORROWS[0] });
    const reading = readReceipt({ status: r.status, logs: r.logs.map((l) => ({ address: l.address, data: l.data, topics: l.topics })) });
    expect(r.status).toBe("success");
    expect(reading.verdict).toBe("FAILED_QUIETLY");
    expect(reading.failure?.detailName).toBe("INSUFFICIENT_LIQUIDITY");
  });
  it("the wallet tool answers for the same transaction", async () => {
    const mcp = await mcpTxStatus(FAILED_BORROWS[0]);
    expect(mcp.reachable).toBe(true);
    expect(mcp.txStatus).toBe("success");
  });
});
