// File: web/test/design-color.ts
// Colour maths for the design teeth: read OKLCH tokens from the one theme source and compute WCAG contrast.
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

const CSS = readFileSync(resolve(__dirname, "../app/globals.css"), "utf8");
const THEME = CSS.slice(CSS.indexOf("@theme {"), CSS.indexOf("}", CSS.indexOf("@theme {")));

export function tokens(): Record<string, [number, number, number]> {
  const out: Record<string, [number, number, number]> = {};
  for (const m of THEME.matchAll(/--color-([a-z-]+):\s*oklch\(([\d.]+)\s+([\d.]+)\s+([\d.]+)\)/g)) {
    out[m[1] ?? ""] = [Number(m[2]), Number(m[3]), Number(m[4])];
  }
  // Legacy aliases (--color-ink: var(--color-ground)) resolve to their target's value.
  for (const m of THEME.matchAll(/--color-([a-z-]+):\s*var\(--color-([a-z-]+)\)/g)) {
    const target = out[m[2] ?? ""];
    if (target) out[m[1] ?? ""] = target;
  }
  return out;
}

/** The alias map: legacy token name to the canonical token it points at. */
export function aliases(): Record<string, string> {
  return Object.fromEntries([...THEME.matchAll(/--color-([a-z-]+):\s*var\(--color-([a-z-]+)\)/g)].map((m) => [m[1] ?? "", m[2] ?? ""]));
}

/** OKLCH to linear sRGB (Ottosson), clamped to the gamut. */
export function oklchToLinear([l, c, h]: [number, number, number]): [number, number, number] {
  const a = c * Math.cos((h * Math.PI) / 180);
  const b = c * Math.sin((h * Math.PI) / 180);
  const l_ = (l + 0.3963377774 * a + 0.2158037573 * b) ** 3;
  const m_ = (l - 0.1055613458 * a - 0.0638541728 * b) ** 3;
  const s_ = (l - 0.0894841775 * a - 1.291485548 * b) ** 3;
  const clamp = (v: number) => Math.min(1, Math.max(0, v));
  return [
    clamp(4.0767416621 * l_ - 3.3077115913 * m_ + 0.2309699292 * s_),
    clamp(-1.2684380046 * l_ + 2.6097574011 * m_ - 0.3413193965 * s_),
    clamp(-0.0041960863 * l_ - 0.7034186147 * m_ + 1.707614701 * s_),
  ];
}

const luminance = (rgb: [number, number, number]) => 0.2126 * rgb[0] + 0.7152 * rgb[1] + 0.0722 * rgb[2];
export function contrast(fg: string, bg: string): number {
  const t = tokens();
  if (!t[fg] || !t[bg]) throw new Error(`missing token ${fg} or ${bg}`);
  const a = luminance(oklchToLinear(t[fg]));
  const b = luminance(oklchToLinear(t[bg]));
  return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
}

