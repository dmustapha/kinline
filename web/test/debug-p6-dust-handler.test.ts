// File: web/test/debug-p6-dust-handler.test.ts
// Debug phase 6 (B-4, B-5, B-6, B-7, B-10, N-8): every read the caps depend on fails closed with its own reason, a drip in
// flight refuses, "Nothing was spent" is said only when nothing can have left the server, and the env cap has a ceiling.
import { describe, expect, it } from "vitest";
import { DEFAULT_DRIP_CONFIG, DRIP_TOTAL_CAP_WEI, EMPTY_DRIP_STATE } from "../../scripts/dust/drip-core";
import { assertFeeCeiling, DRIP_LABEL, dripConfigFromEnv, DripSendError, handleDrip, MAX_DRIP_GAS_PRICE_WEI, type DripDeps } from "../lib/dust-handler";

const VISITOR = "0x00000000000000000000000000000000000000c1";

function deps(over: Partial<DripDeps> = {}) {
  const sent: string[] = [];
  const d: DripDeps = {
    getBalance: async () => 0n,
    isContract: async () => false,
    loadState: async () => EMPTY_DRIP_STATE,
    dustBalance: async () => 10n ** 18n,
    nonces: async () => ({ latest: 4, pending: 4 }),
    send: async (to) => { sent.push(to); return "0xabc"; },
    team: [],
    config: DEFAULT_DRIP_CONFIG,
    ...over,
  };
  return { d, sent };
}

const down = async (): Promise<never> => { throw new Error("down"); };

describe("fail-closed reads", () => {
  it("answers 503 LEDGER_UNAVAILABLE and sends nothing when the ledger read rejects (B-4)", async () => {
    const { d, sent } = deps({ loadState: down });
    const r = await handleDrip(d, VISITOR);
    expect([r.status, r.body.ok === false && r.body.reason]).toEqual([503, "LEDGER_UNAVAILABLE"]);
    expect(sent).toEqual([]);
  });
  it("isContract rejecting means no send (B-6)", async () => {
    const { d, sent } = deps({ isContract: down });
    const r = await handleDrip(d, VISITOR);
    expect([r.status, r.body.ok === false && r.body.reason]).toEqual([503, "RPC_UNAVAILABLE"]);
    expect(sent).toEqual([]);
  });
  it("getBalance or dustBalance rejecting means no send (B-6)", async () => {
    for (const over of [{ getBalance: down }, { dustBalance: down }, { nonces: down }]) {
      const { d, sent } = deps(over);
      const r = await handleDrip(d, VISITOR);
      expect(r.body.ok === false && r.body.reason).toBe("RPC_UNAVAILABLE");
      expect(sent).toEqual([]);
    }
  });
});

describe("drip in flight (B-5)", () => {
  it("refuses while the dust wallet has a pending nonce gap", async () => {
    const { d, sent } = deps({ nonces: async () => ({ latest: 4, pending: 5 }) });
    const r = await handleDrip(d, VISITOR);
    expect([r.status, r.body.ok === false && r.body.reason]).toEqual([409, "BUSY_TRY_AGAIN"]);
    expect(r.body.ok === false && r.body.message).toMatch(/few seconds/);
    expect(sent).toEqual([]);
  });
});

describe("honest send outcomes (B-7)", () => {
  it("a send that may have been broadcast never says Nothing was spent, and carries the hash", async () => {
    const r = await handleDrip(deps({ send: async () => { throw new DripSendError(true, "timeout", "0xfeed"); } }).d, VISITOR);
    expect(r.status).toBe(502);
    expect(r.body.ok === false && r.body.reason).toBe("SEND_UNCERTAIN");
    expect(r.body.ok === false && r.body.message).not.toMatch(/Nothing was spent/);
    expect(r.body.ok === false && r.body.txHash).toBe("0xfeed");
  });
  it("an unknown error is treated as possibly broadcast", async () => {
    const r = await handleDrip(deps({ send: down }).d, VISITOR);
    expect(r.body.ok === false && r.body.reason).toBe("SEND_UNCERTAIN");
  });
  it("only a provably unsent drip says Nothing was spent", async () => {
    const r = await handleDrip(deps({ send: async () => { throw new DripSendError(false, "fee too high"); } }).d, VISITOR);
    expect(r.body.ok === false && r.body.reason).toBe("SEND_FAILED");
    expect(r.body.ok === false && r.body.message).toMatch(/Nothing was spent/);
  });
});

describe("ceilings (B-10)", () => {
  it("DRIP_TOTAL_CAP_QIE above 0.30 is ignored", () => {
    expect(dripConfigFromEnv({ DRIP_TOTAL_CAP_QIE: "30" }).totalCapWei).toBe(DRIP_TOTAL_CAP_WEI);
    expect(dripConfigFromEnv({ DRIP_TOTAL_CAP_QIE: "0.31" }).totalCapWei).toBe(DRIP_TOTAL_CAP_WEI);
    expect(dripConfigFromEnv({ DRIP_TOTAL_CAP_QIE: "0.06" }).totalCapWei).toBe(60_000_000_000_000_000n);
    expect(dripConfigFromEnv({}).totalCapWei).toBe(DRIP_TOTAL_CAP_WEI);
    expect(dripConfigFromEnv({ DRIP_ENABLED: "false" }).enabled).toBe(false);
  });
  it("refuses to sign above the fee ceiling, as a provably unsent failure", () => {
    expect(() => assertFeeCeiling({ gasPrice: MAX_DRIP_GAS_PRICE_WEI })).not.toThrow();
    expect(() => assertFeeCeiling({ maxFeePerGas: 1_100_000_000n })).not.toThrow();
    for (const fees of [{ gasPrice: MAX_DRIP_GAS_PRICE_WEI + 1n }, { maxFeePerGas: 10n ** 12n }, {}]) {
      try {
        assertFeeCeiling(fees);
        expect.unreachable("fee ceiling did not throw");
      } catch (err) {
        expect(err instanceof DripSendError && err.broadcast).toBe(false);
      }
    }
  });
});

describe("copy (N-8)", () => {
  it("the success label says the drip is on its way, not that it landed", () => {
    expect(DRIP_LABEL).toMatch(/on its way/);
  });
});
