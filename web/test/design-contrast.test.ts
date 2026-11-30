// File: web/test/design-contrast.test.ts
// Design tooth: parse the OKLCH colour tokens from the one theme source (app/globals.css), convert OKLCH -> OKLab ->
// linear sRGB -> WCAG relative luminance, and assert every text/background pair the Waterline screens use meets WCAG 2.2
// AA (4.5:1 text, 3:1 for UI boundaries and the focus ring). Every plane is checked against every text role.
import { describe, expect, it } from "vitest";
import { aliases, contrast, tokens } from "./design-color";

const PLANES = ["deep", "well", "ground", "sheet", "plate"];
const TEXT = ["text", "dim", "faint", "foam", "sodium", "sodium-bright", "emerald", "garnet", "sapphire"];

describe("computed WCAG contrast over the Waterline tokens", () => {
  it("parses every colour role", () => {
    expect(Object.keys(tokens()).length).toBeGreaterThanOrEqual(30);
  });

  for (const fg of TEXT) {
    for (const bg of PLANES) {
      it(`${fg} text on ${bg} is at least 4.5:1`, () => {
        expect(contrast(fg, bg)).toBeGreaterThanOrEqual(4.5);
      });
    }
  }

  it("button text (on-sodium) on the sodium button and its hover is at least 4.5:1", () => {
    expect(contrast("on-sodium", "sodium")).toBeGreaterThanOrEqual(4.5);
    expect(contrast("on-sodium", "sodium-bright")).toBeGreaterThanOrEqual(4.5);
  });

  it("the sodium focus ring is at least 3:1 against every plane (WCAG 1.4.11, 2.4.13)", () => {
    for (const bg of PLANES) expect(contrast("sodium", bg)).toBeGreaterThanOrEqual(3);
  });

  it("control boundaries (line-strong) are at least 3:1 against every plane they sit on", () => {
    for (const bg of PLANES) expect(contrast("line-strong", bg), bg).toBeGreaterThanOrEqual(3);
  });

  it("the drawn rescue line (garnet-rule) is at least 3:1 against the harbour planes", () => {
    for (const bg of ["deep", "ground", "sheet", "plate"]) expect(contrast("garnet-rule", bg)).toBeGreaterThanOrEqual(3);
  });

  it("legacy aliases point at real tokens (kept only while v1 components migrate)", () => {
    const t = tokens();
    for (const [alias, target] of Object.entries(aliases())) expect(t[alias], `${alias} -> ${target}`).toEqual(t[target]);
    expect(Object.keys(aliases()).sort()).toEqual(["amber", "amber-bright", "amber-deep", "ink", "panel", "raised"]);
  });

  it("the QR code is pure black on white", () => {
    expect(contrast("qr-ink", "qr-paper")).toBeGreaterThan(20);
  });
});
