// File: web/test/evidence-third-party.test.ts
// Pins the /evidence citation of the third-party rescue: first band on the page, explorer link, read-only recompute,
// and a borrower that is not on the TEAM list.
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { THIRD_PARTY_RESCUE } from "../app/evidence/ThirdPartyBand";
import { teamLabel } from "../lib/team";

const read = (p: string) => readFileSync(resolve(__dirname, "..", p), "utf8");

describe("/evidence third-party rescue", () => {
  it("cites tx 0xeb8028a0 with health 1.125 to 1.50 for a borrower that is not ours", () => {
    expect(THIRD_PARTY_RESCUE.tx).toBe("0xeb8028a0951c7ed55035c0d4198bef3662f95c7b9b956b332e4cd45a3cc9f2d5");
    expect([THIRD_PARTY_RESCUE.hfBefore, THIRD_PARTY_RESCUE.hfAfter]).toEqual(["1.125", "1.50"]);
    expect(teamLabel(THIRD_PARTY_RESCUE.borrower)).toBeNull();
  });
  it("is the first band, links the explorer and gives a read-only cast call", () => {
    const page = read("app/evidence/page.tsx");
    expect(page.indexOf("<ThirdPartyBand />")).toBeLessThan(page.indexOf("<CensusBand"));
    const band = read("app/evidence/ThirdPartyBand.tsx");
    expect(band).toContain("explorerTx(r.tx)");
    expect(band).toContain("cast call");
    expect(band).not.toMatch(/cast send|\u2014/);
  });
});
