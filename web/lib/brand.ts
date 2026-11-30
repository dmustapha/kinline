// File: web/lib/brand.ts
// The audited colour literals outside globals.css. Two places cannot read CSS variables: the <meta name="theme-color"> tag
// and the share image (rendered by next/og at build time). Every value here is the exact OKLCH->sRGB conversion of its
// token in app/globals.css (ground; and for the share image ink = ground, text, dim, amber = sodium, emerald, garnet),
// asserted by test/design-token-discipline.test.ts and test/design-system-parity.design.test.ts.
export const BROWSER_THEME_COLOR = "#161112";
export const SHARE_COLORS = { ink: "#161112", text: "#f3e9df", dim: "#c0afa0", amber: "#e07a44", emerald: "#7cbd96", garnet: "#d9656f" } as const;
