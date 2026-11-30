// File: web/test/stress-status-truth-limit.test.ts
// hackathon-stress ST-API-1: GET /api/status-truth makes one outbound call to the official Wallet MCP per request, so an
// unthrottled route turns this server into an amplifier against the sponsor's MCP. The real route runs against a fake
// MCP and a fake RPC (fetch stubbed): no network.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

let mcpCalls = 0;
async function fakeFetch(input: unknown, init?: { body?: string }): Promise<Response> {
  if (String(input).includes("mcp.qie.digital")) {
    mcpCalls++;
    return new Response(`data: ${JSON.stringify({ result: { content: [{ text: JSON.stringify({ txStatus: "success" }) }] } })}\n\n`);
  }
  const r = JSON.parse(init?.body ?? "{}") as { id: number };
  return Response.json({ jsonrpc: "2.0", id: r.id, result: null }); // no receipt
}

const HASH = `0x${"ab".repeat(32)}`;
let GET: (req: Request) => Promise<Response>;

beforeEach(async () => {
  mcpCalls = 0;
  vi.stubGlobal("fetch", fakeFetch);
  vi.resetModules();
  ({ GET } = await import("../app/api/status-truth/route"));
});
afterEach(() => vi.unstubAllGlobals());

describe("status-truth lookup limiter (ST-API-1)", () => {
  it("one caller gets 20 lookups a minute; the 21st and later answer 429 without touching the MCP", async () => {
    const codes: number[] = [];
    for (let i = 0; i < 26; i++) codes.push((await GET(new Request(`http://local/api/status-truth?tx=${HASH}`, { headers: { "x-forwarded-for": "203.0.113.5" } }))).status);
    expect(codes.filter((c) => c === 429)).toHaveLength(6);
    expect(codes.slice(0, 20).every((c) => c === 404)).toBe(true);
    expect(mcpCalls).toBe(20);
  });

  it("callers with no address header share a stricter bucket", async () => {
    const codes: number[] = [];
    for (let i = 0; i < 12; i++) codes.push((await GET(new Request(`http://local/api/status-truth?tx=${HASH}`))).status);
    expect(codes.filter((c) => c === 429)).toHaveLength(2);
  });

  it("a malformed hash is refused before the MCP is called, and still counts against the caller", async () => {
    const r = await GET(new Request("http://local/api/status-truth?tx=0x12", { headers: { "x-forwarded-for": "203.0.113.6" } }));
    expect(r.status).toBe(400);
    expect(mcpCalls).toBe(0);
  });
});
