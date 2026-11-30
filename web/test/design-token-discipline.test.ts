// File: web/test/design-token-discipline.test.ts
// Design tooth (dreyth kit, adapted): tokens are enforced, not documented. Every .tsx/.ts under app, components and
// features must use theme tokens only: no raw hex, rgb()/rgba()/hsl()/oklch() colour literals, no Tailwind arbitrary
// values (x-[...]), and inline style={{ }} may only pass CSS custom properties (--name). The single audited literal is the
// browser chrome colour in lib/brand.ts, which must match the --color-ground token.
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { BROWSER_THEME_COLOR } from "../lib/brand";
import { oklchToLinear, tokens } from "./design-color";

const WEB = resolve(__dirname, "..");

function walk(dir: string, out: string[] = []): string[] {
  for (const name of readdirSync(dir)) {
    const full = join(dir, name);
    if (statSync(full).isDirectory()) walk(full, out);
    else if (/\.tsx?$/.test(name) && !/\.test\.tsx?$/.test(name)) out.push(full);
  }
  return out;
}

// Audited exception: the share image is rendered by next/og (satori), which only takes inline styles. It may use inline
// style, but its colours must come from SHARE_COLORS in lib/brand.ts (asserted below), never raw literals.
const SHARE_IMAGE = join(WEB, "app/opengraph-image.tsx");
const FILES = ["app", "components", "features"].flatMap((d) => walk(join(WEB, d)));
const RULES: [string, RegExp][] = [
  ["raw hex colour", /(["'`\s(])#[0-9a-fA-F]{3,8}\b(?![-\w])/],
  ["raw colour function", /\b(rgba?|hsla?|oklch|oklab|lab|lch)\(/],
  ["Tailwind arbitrary value", /[\w:-]-\[[^\]]+\]/],
  ["inline style that is not a custom property", /style=\{\{(?!\s*["']--)/],
];

describe("token discipline: components reference the theme, never raw values", () => {
  it("scans the app", () => {
    expect(FILES.length).toBeGreaterThan(30);
  });

  for (const [name, re] of RULES) {
    it(`no ${name} outside app/globals.css`, () => {
      const scope = name.startsWith("inline style") ? FILES.filter((f) => f !== SHARE_IMAGE) : FILES;
      const hits = scope.filter((f) => readFileSync(f, "utf8").split("\n").some((line) => !line.includes("://") && re.test(line)))
        .map((f) => f.replace(WEB + "/", ""));
      expect(hits).toEqual([]);
    });
  }

  it("the share image takes its colours from lib/brand.ts only", () => {
    const src = readFileSync(SHARE_IMAGE, "utf8");
    expect(src).toContain("SHARE_COLORS");
    expect(src).not.toMatch(/#[0-9a-fA-F]{3,8}\b/);
  });

  it("the one audited literal (browser chrome colour) matches the --color-ground token", () => {
    const ink = tokens().ground;
    if (!ink) throw new Error("no --color-ground token");
    const [r = 0, g = 0, b = 0] = oklchToLinear(ink).map((v) => Math.round(255 * (v <= 0.0031308 ? 12.92 * v : 1.055 * v ** (1 / 2.4) - 0.055)));
    const hex = `#${[r, g, b].map((v) => v.toString(16).padStart(2, "0")).join("")}`;
    const near = (x: string, y: string) => [1, 3, 5].every((i) => Math.abs(parseInt(x.slice(i, i + 2), 16) - parseInt(y.slice(i, i + 2), 16)) <= 2);
    expect(near(BROWSER_THEME_COLOR, hex), `${BROWSER_THEME_COLOR} vs ${hex}`).toBe(true);
  });
});
