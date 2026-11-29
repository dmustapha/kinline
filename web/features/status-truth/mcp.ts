// File: web/features/status-truth/mcp.ts
// The ONLY caller of the official Wallet MCP (https://mcp.qie.digital/mcp). Server-side, read-only, no key.
// Nothing outside web/features/status-truth and web/app/api/status-truth may import this file (INVARIANT 7).
const MCP_URL = "https://mcp.qie.digital/mcp";

export interface McpTxStatus {
  reachable: boolean;
  txStatus: string | null;
  raw: unknown;
  error: string | null;
}

/** The server answers as Server-Sent Events: pick the last `data:` line and parse it as JSON. */
export function parseSse(body: string): unknown {
  const lines = body.split("\n").filter((l) => l.startsWith("data:"));
  const last = lines[lines.length - 1];
  if (!last) throw new Error("no data line in the MCP response");
  return JSON.parse(last.slice(5).trim());
}

export function extractStatus(payload: unknown): string | null {
  const result = (payload as { result?: { content?: Array<{ text?: string }> } } | null)?.result;
  const text = result?.content?.[0]?.text;
  if (typeof text !== "string") return null;
  try {
    const inner = JSON.parse(text) as { txStatus?: unknown; status?: unknown };
    const value = inner.txStatus ?? inner.status;
    return typeof value === "string" ? value : null;
  } catch {
    return null;
  }
}

export async function mcpTxStatus(txHash: string): Promise<McpTxStatus> {
  try {
    const res = await fetch(MCP_URL, {
      method: "POST",
      headers: { "content-type": "application/json", accept: "application/json, text/event-stream" },
      body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "tools/call", params: { name: "qie_get_tx_status", arguments: { txHash, network: "mainnet" } } }),
      signal: AbortSignal.timeout(15_000),
    });
    if (!res.ok) return { reachable: false, txStatus: null, raw: null, error: `HTTP ${res.status}` };
    const payload = parseSse(await res.text());
    return { reachable: true, txStatus: extractStatus(payload), raw: payload, error: null };
  } catch (err) {
    return { reachable: false, txStatus: null, raw: null, error: (err as Error).message };
  }
}
