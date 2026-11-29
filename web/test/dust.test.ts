// File: web/test/dust.test.ts
// The dust route core and the on-chain ledger, tested against local fakes only: no key, no chain, no mainnet write.
import { createServer, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { DEFAULT_DRIP_CONFIG } from "../../scripts/dust/drip-core";
import { handleDrip, type DripDeps } from "../lib/dust-handler";
import { loadDripState, stateFromTransfers } from "../lib/dust-ledger";
import { RateLimiter } from "../lib/rate-limit";

const DUST = "0x00000000000000000000000000000000000d0575";
const VISITOR = "0x00000000000000000000000000000000000000a1";
const TEAM = "0xc4bd90e6b3f7ba72579c708a5c2aa08b28ed034d";

function deps(over: Partial<DripDeps> = {}) {
  const sent: Array<{ to: string; wei: bigint }> = [];
  const d: DripDeps = {
    getBalance: async () => 0n,
    isContract: async () => false,
    loadState: async () => stateFromTransfers(DUST, sent.map((s) => ({ from: DUST, to: s.to, value: s.wei.toString(), hash: "0x" }))),
    dustBalance: async () => 10n ** 18n,
    send: async (to, wei) => { sent.push({ to, wei }); return "0xabc"; },
    team: [TEAM],
    config: DEFAULT_DRIP_CONFIG,
    ...over,
  };
  return { d, sent };
}

describe("drip handler", () => {
  it("sends 0.03 QIE once and refuses the second request", async () => {
    const { d, sent } = deps();
    const first = await handleDrip(d, VISITOR);
    expect(first.status).toBe(200);
    expect(sent).toEqual([{ to: VISITOR, wei: 30_000_000_000_000_000n }]);
    const second = await handleDrip(d, VISITOR);
    expect(second.status).toBe(409);
    expect(second.body.ok === false && second.body.reason).toBe("ALREADY_DRIPPED");
  });
  it("refuses TEAM, contract, rich and malformed addresses", async () => {
    expect((await handleDrip(deps().d, TEAM)).status).toBe(403);
    expect((await handleDrip(deps({ isContract: async () => true }).d, VISITOR)).status).toBe(403);
    const rich = await handleDrip(deps({ getBalance: async () => 10n ** 17n }).d, VISITOR);
    expect(rich.body.ok === false && rich.body.reason).toBe("ALREADY_HAS_GAS");
    expect((await handleDrip(deps().d, "nope")).status).toBe(400);
    expect((await handleDrip(deps().d, 42)).status).toBe(400);
  });
  it("stops at the total cap and when the wallet is empty", async () => {
    const { d } = deps();
    let ok = 0;
    for (let i = 1; i <= 12; i++) {
      const r = await handleDrip(d, `0x${i.toString(16).padStart(40, "0")}`.replace("0x000", "0x00a"));
      if (r.status === 200) ok++;
    }
    expect(ok).toBe(10);
    const empty = await handleDrip(deps({ dustBalance: async () => 0n }).d, VISITOR);
    expect(empty.body.ok === false && empty.body.reason).toBe("DUST_EMPTY");
  });
  it("reports a failed send without spending", async () => {
    const r = await handleDrip(deps({ send: async () => { throw new Error("rpc down"); } }).d, VISITOR);
    expect(r.status).toBe(502);
  });
  it("the disabled flag wins", async () => {
    const r = await handleDrip(deps({ config: { ...DEFAULT_DRIP_CONFIG, enabled: false } }).d, VISITOR);
    expect(r.status).toBe(403);
  });
  it("serialises two simultaneous requests for one address into one send", async () => {
    const { d, sent } = deps();
    const [a, b] = await Promise.all([handleDrip(d, VISITOR), handleDrip(d, VISITOR)]);
    expect([a.status, b.status].sort()).toEqual([200, 409]);
    expect(sent).toHaveLength(1);
  });
});

describe("rate limiter", () => {
  it("allows five a minute per caller", () => {
    const l = new RateLimiter(5, 60_000);
    const results = Array.from({ length: 7 }, () => l.allow("1.2.3.4", 1000));
    expect(results.filter(Boolean)).toHaveLength(5);
    expect(l.allow("1.2.3.4", 61_001)).toBe(true);
  });
});

describe("on-chain ledger (local explorer test server)", () => {
  let server: Server;
  let base = "";
  beforeAll(async () => {
    server = createServer((_req, res) => {
      res.setHeader("content-type", "application/json");
      res.end(JSON.stringify({ result: [
        { from: DUST, to: VISITOR, value: "30000000000000000", isError: "0", hash: "0x1" },
        { from: DUST, to: TEAM, value: "30000000000000000", isError: "1", hash: "0x2" },
        { from: VISITOR, to: DUST, value: "5", isError: "0", hash: "0x3" },
      ] }));
    });
    await new Promise<void>((r) => server.listen(0, "127.0.0.1", r));
    base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  });
  afterAll(() => new Promise<void>((r) => server.close(() => r())));

  it("rebuilds the per-address and total state from outgoing transfers only, skipping failed ones", async () => {
    const state = await loadDripState(DUST, base);
    expect(state.dripped[VISITOR]).toBe(30_000_000_000_000_000n);
    expect(state.dripped[TEAM]).toBeUndefined();
    expect(state.totalWei).toBe(30_000_000_000_000_000n);
  });
});
