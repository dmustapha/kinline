// File: web/test/debug-p6-team-label.test.ts
// F-6, INVARIANT 6: TEAM wallets carry the TEAM label everywhere a rescue or pledge address is shown.
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, resolve } from "node:path";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { CensusStrip } from "../components/CensusStrip";
import type { Census } from "../lib/census-core";
import { labelFor, teamAddressFor } from "../lib/team";

const WEB = resolve(__dirname, "..");
const CALLER = "0x6e0956A15994e964B558505820E433F3bda89363";
const NEAR_LINE = "0x85dc8944ED69055938B61a5b6478045Dffca47dF";

function census(): Census {
  return {
    schema: "kinline.census.v1", block: 1, deployed: true, headline: "h",
    market: { everBorrowed: 1, liveDebtNow: 1, repaysTotal: 0, thirdPartyRepays: 0, liquidationsEver: 0 },
    kinline: { participants: [], pledgedBorrowers: [], tierA: 0, tierB: 0, externalCount: 0, activePledges: 0 },
    team: [], external: [], releases: [], state: [], computedFrom: [],
    rescues: [{ borrower: NEAR_LINE, caller: CALLER, repaid: "45640", tip: "2282", debtAfter: "0", tx: "0x01", block: 1 }],
  };
}

function walk(dir: string, out: string[] = []): string[] {
  for (const name of readdirSync(dir)) {
    const full = join(dir, name);
    if (statSync(full).isDirectory()) walk(full, out);
    else if (/\.tsx?$/.test(name)) out.push(full);
  }
  return out;
}

describe("TEAM labels (F-6)", () => {
  it("the landing census strip names the TEAM caller and the TEAM borrower", () => {
    const html = renderToStaticMarkup(createElement(CensusStrip, { census: census(), stale: false }));
    expect(html).toContain("TEAM CALLER");
    expect(html).toContain("TEAM BORROWER-NEAR-LINE");
  });

  it("labelFor gives the label for ours and the short address otherwise", () => {
    expect(labelFor(CALLER.toLowerCase())).toBe("TEAM CALLER");
    expect(labelFor("0x00000000000000000000000000000000000000a1")).toMatch(/^0x0000/);
    expect(teamAddressFor("BORROWER-NEAR-LINE")).toBe(NEAR_LINE);
  });

  it("no page shortens a caller, backer or borrower outside the Who component", () => {
    const files = ["app", "components", "features"].flatMap((d) => walk(join(WEB, d))).filter((f) => !f.endsWith("Who.tsx"));
    const bad = files.filter((f) => /shortAddress\([^)]*\.(caller|backer|borrower)\b/.test(readFileSync(f, "utf8")));
    expect(bad).toEqual([]);
  });

  it("the TEAM label is never printed twice ('TEAM ... (TEAM)')", () => {
    const src = ["BackSeatForm", "LoanPage", "LoanFacts"].map((f) => readFileSync(join(WEB, `components/loan/${f}.tsx`), "utf8")).join("\n");
    expect(src).not.toMatch(/\{label\} \(TEAM\)|TEAM-owned/);
  });
});
