// File: web/test/loans-board.test.ts
// /loans (W5): rows read from the vault are ordered under the line first, each says its state in one plain sentence,
// the filters keep the right loans, a pasted address is refused with its reason, and a census error is never "no loans".
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { boardSentence, filterFrom, filterRows, pasteProblem, rowFrom, rowSentence, sortRows, type LoanRow } from "../app/loans/loan-rows";

const hf = (v: number) => BigInt(Math.round(v * 1e6)) * 10n ** 12n;
const NO_PLEDGE = { backer: "0x0000000000000000000000000000000000000000", amount: 0n, expiry: 0, lastRescue: 0, active: false } as const;
const ACTIVE = { ...NO_PLEDGE, amount: 80_000n, expiry: 2_000_000_000, active: true } as const;
const NOW = 1_800_000_000;
const MAX = 2n ** 256n - 1n;

const row = (addr: string, v: number | "none", pledge = NO_PLEDGE as typeof NO_PLEDGE | typeof ACTIVE): LoanRow =>
  rowFrom(addr, v === "none" ? { hf: MAX, debt: 0n } : { hf: hf(v), debt: 59_600n }, pledge, NOW);

describe("loans board rows", () => {
  it("reads a loan under the line in plain words", () => {
    const r = row("0x8cda928514d6f03a2f3b6d0c592bd45c92218300", 1.128);
    expect(r.kind).toBe("under");
    expect(rowSentence(r)).toBe("1.12, under the line, no backer yet");
    expect(r.debt).toBe("0.0596");
  });

  it("cuts health, never rounds it up across the line", () => {
    expect(rowSentence(row("0x01", 1.2496))).toMatch(/^1\.24, under the line/);
  });

  it("orders below the water, then under the line, then by health; closed loans last", () => {
    const rows = sortRows([row("0xa", 2.33), row("0xb", "none"), row("0xc", 1.13), row("0xd", 0.98), row("0xe", 1.39), row("0xf", 463.3)]);
    expect(rows.map((r) => r.address)).toEqual(["0xd", "0xc", "0xe", "0xa", "0xf", "0xb"]);
    expect(rows.map((r) => r.kind)).toEqual(["underwater", "under", "near", "safe", "far", "no-loan"]);
  });

  it("says when a backer has tied on, and when there is no loan", () => {
    expect(rowSentence(row("0x1", 1.39, ACTIVE))).toBe("1.39, above the line, short of the target, backed, the pledge is active");
    expect(rowSentence(row("0x2", "none"))).toBe("No loan open now");
    expect(rowSentence(rowFrom("0x3", { hf: 0n, debt: 5n }, NO_PLEDGE, NOW))).toBe("Health not shown right now, no backer yet");
  });

  it("filters: under the line, and backable (open with no pledge)", () => {
    const rows = [row("0xa", 1.13), row("0xb", 1.39, ACTIVE), row("0xc", "none"), row("0xd", 2)];
    expect(filterRows(rows, "under").map((r) => r.address)).toEqual(["0xa"]);
    expect(filterRows(rows, "backable").map((r) => r.address)).toEqual(["0xa", "0xd"]);
    expect(filterRows(rows, "all")).toHaveLength(4);
    expect(filterFrom("backable")).toBe("backable");
    expect(filterFrom("<script>")).toBe("all");
    expect(filterFrom(null)).toBe("all");
  });

  it("the board sentence counts open loans only and says plainly when none is backed", () => {
    const rows = [row("0xa", 1.13), row("0xb", 1.39), row("0xc", "none")];
    expect(boardSentence(rows, 12275755)).toBe("2 open loans on QIELend at block 12,275,755. 1 sits under the rescue line. None has a backer yet.");
    expect(boardSentence([row("0xb", 1.39)], null)).toBe("1 open loan on QIELend. No loan is under the line right now. It has no backer yet.");
  });

  it("explains why a pasted address cannot be opened", () => {
    expect(pasteProblem("")).toBeNull();
    expect(pasteProblem("0x8cda928514d6f03a2f3b6d0c592bd45c92218300")).toBeNull();
    expect(pasteProblem("8cda928514d6f03a2f3b6d0c592bd45c92218300")).toMatch(/starts with 0x/);
    expect(pasteProblem("0x8cda9285")).toMatch(/has 8 characters after 0x; an address has exactly 40/);
    expect(pasteProblem("0x8cda928514d6f03a2f3b6d0c592bd45c9221830z")).toMatch(/digits 0 to 9 and the letters a to f/);
    expect(pasteProblem("0x8CDA928514d6f03a2f3b6d0c592bd45c92218300")).toMatch(/checksum/);
  });

  it("a census error is never read as an empty list, and shipped copy has no em dash", () => {
    const src = readFileSync(resolve(__dirname, "../app/loans/LoansBoard.tsx"), "utf8");
    expect(src).toMatch(/if \(!r\.ok\) throw/);
    expect(src).toContain("This is not an empty list");
    expect(src).toContain("/loan/${row.address}#back");
    for (const f of ["app/loans/LoansBoard.tsx", "app/loans/loan-rows.ts", "app/loans/Berth.tsx"]) {
      expect(readFileSync(resolve(__dirname, "..", f), "utf8")).not.toContain("—");
    }
  });
});

