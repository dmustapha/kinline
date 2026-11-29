// File: web/test/debug-p6-health.test.ts
// Phase 6 regression (B-14): /api/health is 503 with ok false when the RPC is unreachable, and keeps its 200 shape otherwise.
import { beforeEach, describe, expect, it, vi } from "vitest";

const stubs = vi.hoisted(() => ({ getBlockNumber: vi.fn<() => Promise<bigint>>() }));
vi.mock("../lib/chain", async (importOriginal) => ({ ...(await importOriginal<object>()), publicClient: { getBlockNumber: stubs.getBlockNumber } }));

const { GET } = await import("../app/api/health/route");

beforeEach(() => {
  stubs.getBlockNumber.mockReset();
});

describe("GET /api/health (B-14)", () => {
  it("answers 503 with ok false when the RPC is unreachable", async () => {
    stubs.getBlockNumber.mockRejectedValue(new Error("fetch failed"));
    const res = await GET();
    expect(res.status).toBe(503);
    const body = (await res.json()) as { ok: boolean; rpc: { reachable: boolean; block: string | null } };
    expect(body.ok).toBe(false);
    expect(body.rpc).toMatchObject({ reachable: false, block: null });
  });
  it("answers 200 with ok true and the same body shape when the RPC answers", async () => {
    stubs.getBlockNumber.mockResolvedValue(12_263_578n);
    const res = await GET();
    expect(res.status).toBe(200);
    const body = (await res.json()) as Record<string, unknown>;
    expect(body.ok).toBe(true);
    expect(Object.keys(body).sort()).toEqual(["build", "dustConfigured", "ok", "rpc", "vault"]);
    expect(body.rpc).toMatchObject({ reachable: true, block: "12263578" });
  });
});
