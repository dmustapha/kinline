// File: web/lib/brand.ts
// The audited colour literals outside globals.css. Two places cannot read CSS variables: the <meta name="theme-color"> tag
// and the share image (rendered by next/og at build time). test/design-token-discipline.test.ts asserts the theme colour
// matches the --color-ink token; the share-image values are the sRGB of the same tokens (ink, text, dim, amber, emerald, garnet). Since design-forge every
// value here is the exact OKLCH->sRGB conversion of its token, asserted by test/design-system-parity.design.test.ts.
export const BROWSER_THEME_COLOR = "#100d09";
export const SHARE_COLORS = { ink: "#100d09", text: "#efebe2", dim: "#c0baaf", amber: "#f3ae51", emerald: "#6dc799", garnet: "#e68488" } as const;
