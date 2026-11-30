// File: web/test/harbour-geometry.test.ts
// The waterline scale map (DESIGN-V2/DESIGN.md 3.1): check values from the proofs, monotonic order, the compressed band,
// the shelf, the underwater sink and the board layout.
import { describe, expect, it } from "vitest";
import {
  BOARD_SCALE, BODY, LOAN_SCALE, boardOrder, boardXs, floatTopY, floatY, hfText, strandWidths, valueSize, yFor,
} from "../components/harbour/geometry";
import { loanPierY } from "../components/harbour/Harbour";

describe("scale map", () => {
  it("matches the proof check values on the board", () => {
    expect(yFor(1, BOARD_SCALE)).toBe(470);
    expect(yFor(1.25, BOARD_SCALE)).toBe(380);
    expect(yFor(1.5, BOARD_SCALE)).toBe(290);
    expect(yFor(1.13, BOARD_SCALE)).toBeCloseTo(423.2, 1);
    expect(yFor(1.39, BOARD_SCALE)).toBeCloseTo(329.6, 1);
    expect(Math.abs(yFor(2.32, BOARD_SCALE) - 222)).toBeLessThan(3);
  });
  it("matches the loan frame rules", () => {
    expect(yFor(1, LOAN_SCALE)).toBe(500);
    expect(yFor(1.25, LOAN_SCALE)).toBe(400);
    expect(yFor(1.5, LOAN_SCALE)).toBe(300);
  });
  it("is strictly higher (smaller y) for more health up to 3, then rests on the shelf", () => {
    const hs = [0.8, 0.95, 1, 1.1, 1.25, 1.4, 1.5, 1.6, 2, 2.5, 3];
    for (const s of [BOARD_SCALE, LOAN_SCALE]) {
      const ys = hs.map((h) => yFor(h, s));
      ys.slice(1).forEach((y, i) => expect(y).toBeLessThan(ys[i] as number));
      expect(yFor(3, s)).toBeCloseTo(s.compressedTopY, 6);
      expect(yFor(40.2, s)).toBe(s.shelfY);
      expect(yFor(461.7, s)).toBe(s.shelfY);
      expect(s.shelfY).toBeLessThan(s.compressedTopY);
    }
  });
  it("is continuous at the break (1.6)", () => {
    expect(yFor(1.6000001, BOARD_SCALE)).toBeCloseTo(yFor(1.6, BOARD_SCALE), 3);
  });
});

describe("float placement", () => {
  it("floats above the water at yFor", () => {
    expect(floatY(1.13, BOARD_SCALE)).toBe(yFor(1.13, BOARD_SCALE));
  });
  it("sinks under the water by at most a quarter body, half submerged just under 1.0", () => {
    expect(floatY(0.9999, BOARD_SCALE)).toBeCloseTo(470, 0);
    expect(floatY(0.75, BOARD_SCALE)).toBe(470 + BODY.board.h / 4);
    expect(floatY(0.1, BOARD_SCALE)).toBe(470 + BODY.board.h / 4);
    expect(floatY(0.9, BOARD_SCALE)).toBeGreaterThan(floatY(0.95, BOARD_SCALE));
  });
  it("hangs an unread loan a quarter unit above the water", () => {
    expect(floatY(null, BOARD_SCALE)).toBe(470 - 90);
    expect(floatY(Number.NaN, LOAN_SCALE)).toBe(500 - 100);
  });
  it("puts the rope's tie point above the float body", () => {
    expect(floatTopY(1.39, BOARD_SCALE)).toBeLessThan(floatY(1.39, BOARD_SCALE) + BODY.board.y);
  });
  it("keeps the loan pier at the proof's 215 unless a healthy float needs the room", () => {
    expect(loanPierY(1.13)).toBe(215);
    expect(loanPierY(null)).toBe(215);
    const high = loanPierY(40);
    expect(high).toBeLessThan(215);
    expect(floatTopY(40, LOAN_SCALE, "loan") - high).toBeGreaterThanOrEqual(60);
  });
});

describe("board layout", () => {
  it("spreads floats from 100 to 560", () => {
    expect(boardXs(0)).toEqual([]);
    expect(boardXs(1)).toEqual([100]);
    expect(boardXs(5)).toEqual([100, 215, 330, 445, 560]);
  });
  it("orders lowest health first and unread last, deterministically", () => {
    const a = boardOrder([
      { address: "0xb", hf: 2.32 }, { address: "0xa", hf: null }, { address: "0xc", hf: 1.13 }, { address: "0xd", hf: 1.13 },
    ]);
    expect(a.map((l) => l.address)).toEqual(["0xc", "0xd", "0xb", "0xa"]);
  });
  it("prints the value bigger the nearer the water", () => {
    expect(valueSize("under-line", "board")).toBe(24);
    expect(valueSize("near", "board")).toBe(20);
    expect(valueSize("far-above", "board")).toBe(17);
    expect(valueSize("safe", "loan")).toBe(40);
    expect(hfText(1.134)).toBe("1.13");
    expect(hfText(461.73)).toBe("461.7");
    expect(hfText(40.2)).toBe("40.2");
    expect(hfText(2.32)).toBe("2.32");
  });
});

describe("money rope strands", () => {
  it("are proportional to the real rescue split, with a 2px floor", () => {
    const w = strandWidths({ pledge: "0.08", repaid: "0.04564", tip: "0.002282", home: "0.032078" });
    expect(w.repaid).toBeCloseTo(12.551, 2);
    expect(w.home).toBeCloseTo(8.821, 2);
    expect(w.tip).toBe(2);
    expect(w.repaid / w.home).toBeCloseTo(0.04564 / 0.032078, 5);
  });
  it("never divides by zero", () => {
    const w = strandWidths({ pledge: "0", repaid: "0", tip: "0", home: "0" });
    expect([w.repaid, w.tip, w.home]).toEqual([2, 2, 2]);
  });
});
