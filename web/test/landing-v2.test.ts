// File: web/test/landing-v2.test.ts
// Pins for the Waterline landing (W3): the rule, the honest premise, the live board's honest failure state, the real
// rescue figures, the register (TEAM banner above the counts, EXTERNAL_COUNT, "not yet"), and no em dash in shipped text.
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { rescueMoney } from "../components/landing/data";
import type { Census } from "../lib/census-core";
import committed from "../../evidence/census.json";

const read = (p: string) => readFileSync(resolve(__dirname, "..", p), "utf8");
const FILES = ["app/page.tsx", "components/landing/HeroBoard.tsx", "components/landing/MoneyBand.tsx", "components/landing/AnatomyBand.tsx", "components/landing/RegisterBand.tsx", "components/landing/data.ts"];
const all = () => FILES.map(read).join("\n");

describe("landing v2 copy", () => {
  it("states the rule and the honest premise directly under it", () => {
    const src = read("app/page.tsx");
    expect(src).toContain("A relative&apos;s pledge can repay one loan, <span className=\"text-sodium\">and nothing else.</span>");
    expect(src).toContain("No liquidation has fired on QIELend yet. Once a loan&apos;s health falls below 1.0, any stranger can liquidate it.");
    expect(src).toContain("when the loan nears the line and anyone presses Rescue");
  });
  it("one primary action to /loans, the two quieter doors, and the live feed age", () => {
    const src = read("app/page.tsx");
    expect(src.match(/btn-primary/g)).toHaveLength(1);
    expect(src).toContain("See the loans near the line");
    expect(src).toContain("Someone sent me a link");
    expect(src).toMatch(/readPrices\(\)/);
  });
  it("a failed census read is a failure, never 'no loans' or a zero", () => {
    expect(read("components/landing/HeroBoard.tsx")).toContain("This is a failed read, not an empty market.");
    expect(read("components/landing/RegisterBand.tsx")).toContain("This is a failed read, not a zero.");
  });
  it("the register keeps the pinned honesty strings and the TEAM banner above the counts", () => {
    const src = read("components/landing/RegisterBand.tsx");
    expect(src).toContain("Demand today is zero.");
    expect(src).toContain("EXTERNAL_COUNT {k.externalCount}");
    expect(src).toContain("{outsideUserLine(k)}");
    expect(read("lib/census-core.ts")).toContain("First outside user: not yet. Written here when it happens.");
    expect(src.indexOf("{TEAM_BANNER}")).toBeLessThan(src.indexOf("<Register census"));
  });
  it("keeps the families note and its 'Proposal, not built' label", () => {
    expect(read("app/page.tsx")).toMatch(/id="families-abroad"[\s\S]*Proposal, not built/);
  });
  it("shipped landing text has no em dash", () => {
    expect(all()).not.toMatch(/—/);
  });
});

describe("landing v2 money band figures", () => {
  it("splits the one real rescue into 0.04564 + 0.002282 + 0.032078 = 0.08", () => {
    const m = rescueMoney(committed as unknown as Census);
    expect(m).not.toBeNull();
    expect(m).toMatchObject({ pledge: "0.08", repaid: "0.04564", tip: "0.002282", home: "0.032078", block: 12262350, hfBefore: 1.18, hfAfter: 1.5 });
  });
  it("falls back to the committed logs when the live census is down", () => {
    expect(rescueMoney(null)?.repaid).toBe("0.04564");
  });
});
