// File: web/test/debug-p6-status-truth.test.ts
// Phase 6 regression (B-12, B-13): disagreement is case-insensitive and covers reverts; no path leaks the raw MCP payload.
import { encodeAbiParameters, encodeEventTopics } from "viem";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { OFFICIAL } from "@adapters/qie/chain";
import { failureAbi } from "../lib/abis";
import type { McpTxStatus } from "../features/status-truth/mcp";

const stubs = vi.hoisted(() => ({
  mcpTxStatus: vi.fn<() => Promise<McpTxStatus>>(),
  getTransactionReceipt: vi.fn<() => Promise<unknown>>(),
}));

vi.mock("../features/status-truth/mcp", () => ({ mcpTxStatus: stubs.mcpTxStatus }));
vi.mock("../lib/chain", async (importOriginal) => ({ ...(await importOriginal<object>()), publicClient: { getTransactionReceipt: stubs.getTransactionReceipt } }));

const { GET } = await import("../app/api/status-truth/route");
const { toolDisagrees } = await import("../features/status-truth/decode");

const HASH = `0x${"12".repeat(32)}`;
const failureLog = {
  address: OFFICIAL.qQUSDC,
  topics: encodeEventTopics({ abi: failureAbi, eventName: "Failure" }),
  data: encodeAbiParameters([{ type: "uint256" }, { type: "uint256" }, { type: "uint256" }], [3n, 14n, 4n]),
};

function mcpSays(txStatus: string | null): McpTxStatus {
  return { reachable: true, txStatus, raw: { secretish: "raw payload" }, error: null };
}

async function call(): Promise<{ status: number; body: Record<string, unknown> }> {
  const res = await GET(new Request(`http://localhost/api/status-truth?tx=${HASH}`));
  return { status: res.status, body: (await res.json()) as Record<string, unknown> };
}

beforeEach(() => {
  stubs.mcpTxStatus.mockReset();
  stubs.getTransactionReceipt.mockReset();
});

describe("status-truth disagreement (B-12)", () => {
  it("'Success' from the tool on a FAILED_QUIETLY receipt is a disagreement", async () => {
    stubs.mcpTxStatus.mockResolvedValue(mcpSays("Success"));
    stubs.getTransactionReceipt.mockResolvedValue({ status: "success", logs: [failureLog] });
    const { body } = await call();
    expect((body.chain as { verdict: string }).verdict).toBe("FAILED_QUIETLY");
    expect(body.disagree).toBe(true);
  });
  it("'SUCCESS' from the tool on a reverted receipt is a disagreement", async () => {
    stubs.mcpTxStatus.mockResolvedValue(mcpSays("SUCCESS"));
    stubs.getTransactionReceipt.mockResolvedValue({ status: "reverted", logs: [] });
    expect((await call()).body.disagree).toBe(true);
  });
  it("agreement and unknowns are not disagreements", () => {
    expect(toolDisagrees("success", "WORKED")).toBe(false);
    expect(toolDisagrees("success", "UNCLEAR")).toBe(false);
    expect(toolDisagrees("failed", "FAILED_QUIETLY")).toBe(false);
    expect(toolDisagrees(null, "REVERTED")).toBe(false);
  });
});

describe("status-truth response shape (B-13)", () => {
  it("the 404 body has no mcp.raw and uses the same mcp projection as the 200", async () => {
    stubs.mcpTxStatus.mockResolvedValue(mcpSays("success"));
    stubs.getTransactionReceipt.mockRejectedValue(new Error("not found"));
    const missing = await call();
    expect(missing.status).toBe(404);
    expect(missing.body.mcp).toEqual({ reachable: true, txStatus: "success", error: null });

    stubs.getTransactionReceipt.mockResolvedValue({ status: "success", logs: [] });
    const found = await call();
    expect(found.status).toBe(200);
    expect(Object.keys(found.body.mcp as object).sort()).toEqual(Object.keys(missing.body.mcp as object).sort());
  });
});
