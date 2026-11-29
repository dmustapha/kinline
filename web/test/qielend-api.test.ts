// File: web/test/qielend-api.test.ts
// Parser tests on a recorded real response shape, plus the fetch path against a local test server (no network).
import { createServer, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { fetchQuote, fetchSupplyAndBorrow, parsePlan, parseQuote, QielendApiError } from "@adapters/qie/qielend-api";

const QUOTE = {
  block: 12256279,
  prices: { qieUsd: 0.16965346, qusdcUsd: 1, oracleFeedAgeSeconds: 84907, oracleStale: true },
  collateralFactorQIE: 0.5,
  maxBorrowableQUSDC: "0.169653",
  maxBorrowableQUSDCRaw: "169653",
  qusdcPoolAvailable: "4012.966865",
  scenarios: [{ pctOfMax: 50, borrowQUSDC: "0.084826", healthFactor: 2.000017, liquidationPriceQIEUsd: 0.084826 }],
  warnings: [],
};

const PLAN = {
  ready: false,
  blockers: ["Wallet holds 0.18857414225 QIE; 2 QIE plus gas is needed."],
  steps: [{ index: 1, id: "wrap", description: "Wrap 2 QIE", tx: { to: "0x0087904d95bee9e5f24dc8852804b547981a9139", data: "0xd0e30db0", value: "0x1bc16d674ec80000" }, simulation: { status: "failed" } }],
};

describe("QIELend REST client", () => {
  let server: Server;
  let base = "";
  beforeAll(async () => {
    server = createServer((req, res) => {
      res.setHeader("content-type", "application/json");
      if (req.url?.startsWith("/quote")) res.end(JSON.stringify(QUOTE));
      else if (req.url?.startsWith("/tx/supply-and-borrow")) res.end(JSON.stringify(PLAN));
      else { res.statusCode = 500; res.end("{}"); }
    });
    await new Promise<void>((r) => server.listen(0, "127.0.0.1", r));
    base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  });
  afterAll(() => new Promise<void>((r) => server.close(() => r())));

  it("parses a quote", () => {
    const q = parseQuote(QUOTE);
    expect(q.maxBorrowableQUSDCRaw).toBe(169_653n);
    expect(q.oracleStale).toBe(true);
    expect(q.scenarios[0]?.healthFactor).toBeCloseTo(2.000017);
  });
  it("parses a builder plan including blockers", () => {
    const p = parsePlan(PLAN);
    expect(p.ready).toBe(false);
    expect(p.steps[0]?.value).toBe(2n * 10n ** 18n);
    expect(p.blockers[0]).toContain("plus gas");
  });
  it("rejects a malformed body instead of guessing", () => {
    expect(() => parseQuote({ block: 1 })).toThrow(QielendApiError);
  });
  it("fetches both endpoints from the test server and surfaces HTTP errors", async () => {
    expect((await fetchQuote("2", "0.1", base)).block).toBe(12_256_279);
    expect((await fetchSupplyAndBorrow("0x8CdA928514D6F03A2F3B6d0c592bd45C92218300", "2", "0.1", base)).steps).toHaveLength(1);
    await expect(fetchQuote("2", "0.1", `${base}/missing`)).rejects.toThrow(QielendApiError);
  });
});
