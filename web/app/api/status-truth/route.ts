// File: web/app/api/status-truth/route.ts
// GET /api/status-truth?tx=<transaction hash>  Wallet-tool answer beside the chain's own reading of the same transaction.
import { NextResponse } from "next/server";
import { publicClient } from "@/lib/chain";
import { readReceipt, toolDisagrees } from "@/features/status-truth/decode";
import { mcpTxStatus, type McpTxStatus } from "@/features/status-truth/mcp";
import { callerKey, RateLimiter, UNKNOWN_CALLER } from "@/lib/rate-limit";

export const dynamic = "force-dynamic";

const HASH = /^0x[0-9a-fA-F]{64}$/;
/** Every lookup costs one call to the official Wallet MCP and one RPC read, so an unthrottled route lets anyone use this
 * server to hammer the sponsor's MCP (stress ST-API-1). A person checks a handful of hashes; 20 a minute is plenty. */
const limiter = new RateLimiter(20, 60_000);
const unknownLimiter = new RateLimiter(10, 60_000);

/** The same projection on every path: the raw MCP payload never leaves the server. */
function mcpView(mcp: McpTxStatus): Pick<McpTxStatus, "reachable" | "txStatus" | "error"> {
  return { reachable: mcp.reachable, txStatus: mcp.txStatus, error: mcp.error };
}

export async function GET(req: Request): Promise<Response> {
  const caller = callerKey(req.headers);
  if (!(caller === UNKNOWN_CALLER ? unknownLimiter : limiter).allow(caller, Date.now())) {
    return NextResponse.json({ ok: false, message: "Too many lookups. Wait a minute and try again." }, { status: 429 });
  }
  const tx = new URL(req.url).searchParams.get("tx") ?? "";
  if (!HASH.test(tx)) return NextResponse.json({ ok: false, message: "Pass ?tx= with a 66-character transaction hash." }, { status: 400 });
  const hash = tx as `0x${string}`;
  const [mcp, receipt] = await Promise.all([mcpTxStatus(hash), publicClient.getTransactionReceipt({ hash }).catch(() => null)]);
  if (!receipt) return NextResponse.json({ ok: false, message: "The chain has no receipt for that hash.", mcp: mcpView(mcp) }, { status: 404 });
  const chain = readReceipt({ status: receipt.status, logs: receipt.logs.map((l) => ({ address: l.address, data: l.data, topics: l.topics })) });
  const disagree = toolDisagrees(mcp.txStatus, chain.verdict);
  return NextResponse.json({ ok: true, tx, mcp: mcpView(mcp), chain, disagree, recorded: false, state: "MCP_PRESENTATION_ONLY" });
}
