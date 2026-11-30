// File: web/app/layout.tsx
import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import type { ReactNode } from "react";
import "./globals.css";
import { Shell } from "@/components/Shell";
import { WalletProvider } from "@/components/WalletProvider";
import { BROWSER_THEME_COLOR } from "@/lib/brand";

// One family (Schibsted Grotesk) for display and prose, one mono (Spline Sans Mono) for numbers, hashes and addresses
// only. Both are the Google Fonts latin variable files (SIL Open Font License 1.1), cut down with fontTools to what the
// app renders: the weight axis pinned (Schibsted 400..700, Spline 400..500) and the glyphs subset to ASCII plus the
// punctuation listed in unicode-range below (the same list for both; next/font needs literals) (46.9 KB + 36.5 KB -> 23.7 KB + 11.0 KB). Characters outside the range fall
// back per glyph to the system stack. Recipe: DESIGN_SYSTEM.md, "Fonts". next/font self-hosts them: no request leaves
// the site at runtime.
const display = localFont({
  src: "./fonts/schibsted-grotesk-wght400-700-ascii.woff2",
  weight: "400 700",
  variable: "--font-schibsted",
  display: "swap",
  adjustFontFallback: "Arial",
  declarations: [{ prop: "unicode-range", value: "U+0020-007E, U+00A0, U+00B7, U+2013-2014, U+2018-2019, U+201C-201D, U+2022, U+2026, U+2192, U+2212" }],
});
const mono = localFont({
  src: "./fonts/spline-sans-mono-wght400-500-ascii.woff2",
  weight: "400 500",
  variable: "--font-spline-mono",
  display: "swap",
  adjustFontFallback: "Arial",
  declarations: [{ prop: "unicode-range", value: "U+0020-007E, U+00A0, U+00B7, U+2013-2014, U+2018-2019, U+201C-201D, U+2022, U+2026, U+2192, U+2212" }],
});

export const metadata: Metadata = {
  title: "Kinline: a backer's pledge that can only repay your QIELend loan",
  description: "A bound backer locks a small pledge that can only repay one person's QIELend dollar loan. Anyone can press Rescue when the loan nears the line.",
};

export const viewport: Viewport = { width: "device-width", initialScale: 1, themeColor: BROWSER_THEME_COLOR };

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" className={`${display.variable} ${mono.variable}`}>
      <body>
        <WalletProvider>
          <Shell>{children}</Shell>
        </WalletProvider>
      </body>
    </html>
  );
}
