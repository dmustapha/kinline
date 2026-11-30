// File: web/test/design-system-parity.design.test.ts
// Design-forge tooth: the formalized design system may not drift from the code. app/globals.css is the binding source;
// DESIGN_SYSTEM.md, brand.json, design/tokens.json, lib/brand.ts, the favicon and the logo are mirrors. This suite fails if
// (1) the @theme block in DESIGN_SYSTEM.md is not byte-for-byte the one in globals.css, (2) any OKLCH string in brand.json or
// tokens.json differs from its token, or (3) any hex mirror is not the exact OKLCH -> sRGB conversion of its token.
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { BROWSER_THEME_COLOR, SHARE_COLORS } from "../lib/brand";
import { oklchToLinear, tokens } from "./design-color";

const ROOT = resolve(__dirname, "../..");
const read = (p: string) => readFileSync(resolve(ROOT, p), "utf8");
const CSS = read("web/app/globals.css");
const THEME_START = CSS.indexOf("@theme {");
const THEME = CSS.slice(THEME_START, CSS.indexOf("\n}", THEME_START) + 2);
const RAW: Record<string, string> = Object.fromEntries(
  [...THEME.matchAll(/--color-([a-z-]+):\s*([^;]+);/g)].map((m) => [m[1] ?? "", (m[2] ?? "").trim()]),
);
const brand = JSON.parse(read("brand.json"));
const designSystem = read("DESIGN_SYSTEM.md");

const channel = (v: number) => Math.round(255 * (v <= 0.0031308 ? 12.92 * v : 1.055 * v ** (1 / 2.4) - 0.055));
function hexOf(name: string): string {
  const t = tokens()[name];
  if (!t) throw new Error(`no --color-${name} token`);
  return `#${oklchToLinear(t).map((v) => channel(v).toString(16).padStart(2, "0")).join("")}`;
}

describe("DESIGN_SYSTEM.md mirrors the code", () => {
  it("carries the @theme block of globals.css byte for byte", () => {
    expect(THEME.length).toBeGreaterThan(500);
    expect(designSystem).toContain("```css\n" + THEME + "\n```");
  });

  it("every OKLCH value in its token table is the token's exact string", () => {
    for (const m of designSystem.matchAll(/\| `--color-([a-z-]+)` \| `(oklch\([^)]*\))` \| `(#[0-9a-f]{6})` \|/g)) {
      expect(RAW[m[1] ?? ""], `--color-${m[1]}`).toBe(m[2]);
      expect(m[3], `--color-${m[1]} hex`).toBe(hexOf(m[1] ?? ""));
    }
    expect([...designSystem.matchAll(/\| `--color-/g)].length).toBeGreaterThanOrEqual(16);
  });
});

describe("brand.json mirrors the code", () => {
  it("every OKLCH token string equals globals.css exactly, and none is missing", () => {
    expect(brand.tokensOklch).toEqual(RAW);
    expect(brand.accentOklch).toBe(RAW.amber);
    expect(brand.inkOklch).toEqual(["well", "ink", "panel", "raised"].map((k) => RAW[k]));
  });

  it("every hex is the exact sRGB of its token", () => {
    for (const [name, hex] of Object.entries(brand.tokensHex as Record<string, string>)) expect(hex, name).toBe(hexOf(name));
    expect(brand.accent).toBe(hexOf("amber"));
    expect(brand.brandColor).toBe(hexOf("amber"));
    expect(brand.ink).toEqual(["well", "ink", "panel", "raised"].map(hexOf));
    expect(brand.semantic).toEqual({ success: hexOf("emerald"), warning: hexOf("amber"), danger: hexOf("garnet"), info: hexOf("sapphire"), rule: hexOf("garnet-rule") });
  });

  it("radii equal the --radius tokens", () => {
    for (const k of ["sm", "md", "lg", "xl"]) expect(`${brand.radii[k]}px`).toBe(THEME.match(new RegExp(`--radius-${k}:\\s*([^;]+);`))?.[1]);
  });

  it("fonts and font files are the ones layout.tsx loads", () => {
    const layout = read("web/app/layout.tsx");
    for (const file of Object.values(brand.fontFiles as Record<string, string>)) expect(layout).toContain(`./${file.replace("web/app/", "")}`);
    expect(brand.fonts.display).toBe("Newsreader");
    expect(brand.fonts.mono).toBe("DM Mono");
  });

  it("states map to tone colours that exist", () => {
    const hexes = Object.values(brand.tokensHex as Record<string, string>);
    expect(brand.statusLegend.length).toBeGreaterThanOrEqual(4);
    for (const row of brand.statusLegend) expect(hexes).toContain(row.color);
  });
});

describe("the other mirrors", () => {
  it("design/tokens.json lists every colour token with its exact value", () => {
    const t = JSON.parse(read("design/tokens.json")).color_roles;
    const flat: Record<string, string> = Object.assign({}, ...Object.values(t).map((group) => group as Record<string, string>));
    for (const [name, value] of Object.entries(RAW)) expect(flat[name], name).toBe(value);
  });

  it("lib/brand.ts hexes are exact conversions", () => {
    expect(BROWSER_THEME_COLOR).toBe(hexOf("ink"));
    for (const [name, hex] of Object.entries(SHARE_COLORS)) expect(hex, name).toBe(hexOf(name));
  });

  it("the favicon is the logo, and both use exact token colours only", () => {
    const icon = read("web/app/icon.svg");
    expect(read("web/public/logo.svg")).toBe(icon);
    const allowed = ["ink", "emerald", "garnet", "amber"].map(hexOf);
    const used = [...icon.matchAll(/#[0-9a-fA-F]{6}/g)].map((m) => m[0].toLowerCase());
    expect(used.length).toBeGreaterThan(0);
    for (const hex of used) expect(allowed).toContain(hex);
  });
});
