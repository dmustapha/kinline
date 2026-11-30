// File: web/lib/brand.ts
// The audited colour literals outside globals.css. Two places cannot read CSS variables: the <meta name="theme-color"> tag
// and the share image (rendered by next/og at build time). Every value here is the exact OKLCH->sRGB conversion of its
// token in app/globals.css (ground; and for the share image ink = ground, text, dim, amber = sodium, emerald, garnet),
// asserted by test/design-token-discipline.test.ts and test/design-system-parity.design.test.ts.
export const BROWSER_THEME_COLOR = "#120f0c";
export const SHARE_COLORS = { ink: "#120f0c", text: "#f2e9d9", dim: "#b8ab95", amber: "#f0a43b", emerald: "#6fbd8f", garnet: "#e06859" } as const;
