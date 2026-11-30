// File: web/test/design-contrast.test.ts
// Design tooth (dreyth kit, adapted): parse the OKLCH colour tokens from the one theme source (app/globals.css), convert
// OKLCH -> OKLab -> linear sRGB -> WCAG relative luminance, and assert every text/background pair the screens use meets
// WCAG 2.2 AA (4.5:1 text, 3:1 for UI boundaries and the focus ring).
import { describe, expect, it } from "vitest";
import { contrast, tokens } from "./design-color";

const GROUNDS = ["well", "ink", "panel", "raised"];
const TEXT = ["text", "dim", "faint", "amber", "amber-bright", "emerald", "garnet", "sapphire"];

describe("computed WCAG contrast over the theme tokens", () => {
  it("parses every colour role", () => {
    expect(Object.keys(tokens()).length).toBeGreaterThanOrEqual(16);
  });

  for (const fg of TEXT) {
    for (const bg of GROUNDS) {
      it(`${fg} text on ${bg} is at least 4.5:1`, () => {
        expect(contrast(fg, bg)).toBeGreaterThanOrEqual(4.5);
      });
    }
  }

  it("button text (well) on the amber button and its hover is at least 4.5:1", () => {
    expect(contrast("well", "amber")).toBeGreaterThanOrEqual(4.5);
    expect(contrast("well", "amber-bright")).toBeGreaterThanOrEqual(4.5);
  });

  it("the amber focus ring is at least 3:1 against every ground (WCAG 1.4.11, 2.4.13)", () => {
    for (const bg of GROUNDS) expect(contrast("amber", bg)).toBeGreaterThanOrEqual(3);
  });

  it("input and control boundaries (line-strong) are at least 3:1 against the well they sit on", () => {
    expect(contrast("line-strong", "well")).toBeGreaterThanOrEqual(3);
  });

  it("the QR code is pure black on white", () => {
    expect(contrast("qr-ink", "qr-paper")).toBeGreaterThan(20);
  });
});
