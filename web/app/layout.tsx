// File: web/app/layout.tsx
import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import type { ReactNode } from "react";
import "./globals.css";
import { Shell } from "@/components/Shell";
import { WalletProvider } from "@/components/WalletProvider";
import { BROWSER_THEME_COLOR } from "@/lib/brand";

// Two Ends type (concept 3): Young Serif for display (one weight), Figtree for prose and controls, and one mono (Spline Sans
// Mono) for numbers, hashes and addresses only. All are the Google Fonts latin files (SIL Open Font License 1.1), cut down
// with fontTools pyftsubset to ASCII plus the punctuation in unicode-range below (Figtree keeps its weight axis). Characters
// outside the range fall back per glyph to the system stack. Recipe: DESIGN_SYSTEM.md, "Fonts". next/font self-hosts them:
// no request leaves the site at runtime.
const display = localFont({
  src: "./fonts/young-serif-400-ascii.woff2",
  weight: "400",
  variable: "--font-young-serif",
  display: "swap",
  adjustFontFallback: "Times New Roman",
  declarations: [{ prop: "unicode-range", value: "U+0020-007E, U+00A0, U+00B7, U+2013-2014, U+2018-2019, U+201C-201D, U+2022, U+2026, U+2192, U+2212" }],
});
const sans = localFont({
  src: "./fonts/figtree-wght400-700-ascii.woff2",
  weight: "300 900",
  variable: "--font-figtree",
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
    <html lang="en" className={`${display.variable} ${sans.variable} ${mono.variable}`}>
      <body>
        <WalletProvider>
          <Shell>{children}</Shell>
        </WalletProvider>
      </body>
    </html>
  );
}
