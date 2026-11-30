// File: web/lib/brand.ts
// The audited colour literals outside globals.css. Two places cannot read CSS variables: the <meta name="theme-color"> tag
// and the share image (rendered by next/og at build time). test/design-token-discipline.test.ts asserts the theme colour
// matches the --color-ink token; the share-image values are the sRGB of the same tokens (ink, text, dim, amber, emerald, garnet).
export const BROWSER_THEME_COLOR = "#100e0b";
export const SHARE_COLORS = { ink: "#100e0b", text: "#f0ebe1", dim: "#c3bbad", amber: "#efaa47", emerald: "#5fc495", garnet: "#e07f86" } as const;
