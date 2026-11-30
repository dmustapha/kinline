// /app/rescue treated a census 503 body as "no loan has had a pledge yet" (a false empty state), and it
// never showed the open QIELend loans, so the landing's main button led to two idle TEAM rows only.
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { censusLists } from "../components/RescueList";
import { computeCensus } from "../lib/census-core";

describe("rescue list census reading", () => {
  it("rejects an error body instead of reading it as an empty list", () => {
    expect(censusLists({ error: "CENSUS_UNAVAILABLE" } as never)).toBeNull();
    expect(censusLists(null)).toBeNull();
  });

  it("returns pledged borrowers and the other live market borrowers, without duplicates", () => {
    const lists = censusLists({
      kinline: { pledgedBorrowers: ["0xAAaa000000000000000000000000000000000001"] },
      market: { liveBorrowers: ["0xaaaa000000000000000000000000000000000001", "0x8cda928514d6f03a2f3b6d0c592bd45c92218300", 7] },
    });
    expect(lists).toEqual({
      pledged: ["0xAAaa000000000000000000000000000000000001"],
      market: ["0x8cda928514d6f03a2f3b6d0c592bd45c92218300"],
    });
  });

  it("keeps working with an older census that has no market list", () => {
    expect(censusLists({ kinline: { pledgedBorrowers: [] } })).toEqual({ pledged: [], market: [] });
  });

  it("the census exposes exactly the addresses with live debt", () => {
    const c = computeCensus({
      block: 1, deployed: true, team: [], fundedByTeam: new Set<string>(), activePledges: 0, liquidations: 0,
      borrows: [{ borrower: "0x01" }, { borrower: "0x02" }], repays: [], pledges: [], rescues: [], releases: [],
      liveDebt: { "0x01": 5n, "0x02": 0n },
    } as never);
    expect(c.market.liveBorrowers).toEqual(["0x01"]);
    expect(c.market.liveDebtNow).toBe(1);
  });

  it("checks the response status before reading the body", () => {
    const src = readFileSync(resolve(__dirname, "../components/RescueList.tsx"), "utf8");
    expect(src).toMatch(/if \(!r\.ok\) throw/);
  });

  it("each open market loan offers a way to back it, and a bad pasted address says why", () => {
    const src = readFileSync(resolve(__dirname, "../components/RescueList.tsx"), "utf8");
    expect(src).toMatch(/href=\{`\/app\/pledge\?borrower=\$\{a\}`\}/);
    expect(src).toMatch(/That is not a wallet address/);
  });
});

describe("health figures are cut, never rounded up across a line", async () => {
  const { healthFigure, formatHealth } = await import("../lib/format");
  it.each([
    [1.2496, "1.24"], [1.25, "1.25"], [0.997, "0.99"], [1.13, "1.13"], [1.128168612930788949, "1.12"], [2.3, "2.30"],
  ])("%s reads %s", (v, want) => expect(healthFigure(v)).toBe(want));
  it("agrees with formatHealth on the raw value just under the trigger", () => {
    expect(healthFigure(1.2496)).toBe(formatHealth(1249600000000000000n));
  });
  it("no component rounds a health value with toFixed", () => {
    for (const f of ["components/RescueList.tsx", "components/DemoGuided.tsx", "components/HealthGauge.tsx", "lib/vault.ts"]) {
      expect(readFileSync(resolve(__dirname, "..", f), "utf8")).not.toMatch(/(reading\.value|\bhf)\.toFixed\(2\)/);
    }
  });
});
