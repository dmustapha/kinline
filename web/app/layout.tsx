// File: web/app/layout.tsx
import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import type { ReactNode } from "react";
import "./globals.css";
import { Shell } from "@/components/Shell";
import { WalletProvider } from "@/components/WalletProvider";
import { BROWSER_THEME_COLOR } from "@/lib/brand";

// One prose family (Newsreader) and one mono for numbers, hashes and addresses only. Both are the Google Fonts latin
// files (SIL Open Font License 1.1) cut down with fontTools to what the app renders: every UI string is ASCII, and the
// only weights in use are 400 to 700. Newsreader keeps its variable weight axis pinned to 400..700 (58 KB -> 24 KB);
// DM Mono is the single 400 cut (8.7 KB -> 4.9 KB). Characters outside the range fall back per glyph to the serif or
// mono stack (the unicode-range below is the same list for both). Recipe: DESIGN_SYSTEM.md, "Fonts". next/font self-hosts them: no request leaves the site at runtime.
const prose = localFont({
  src: "./fonts/newsreader-wght400-700-ascii.woff2",
  weight: "400 700",
  variable: "--font-newsreader",
  display: "swap",
  adjustFontFallback: "Times New Roman",
  declarations: [{ prop: "unicode-range", value: "U+0020-007E, U+00A0, U+00B7, U+2013-2014, U+2018-2019, U+201C-201D, U+2022, U+2026, U+2212" }],
});
const mono = localFont({
  src: "./fonts/dm-mono-400-ascii.woff2",
  weight: "400",
  variable: "--font-dm-mono",
  display: "swap",
  adjustFontFallback: "Arial",
  declarations: [{ prop: "unicode-range", value: "U+0020-007E, U+00A0, U+00B7, U+2013-2014, U+2018-2019, U+201C-201D, U+2022, U+2026, U+2212" }],
});

export const metadata: Metadata = {
  title: "Kinline: a backer's pledge that can only repay your QIELend loan",
  description: "A bound backer locks a small pledge that can only repay one person's QIELend dollar loan. Anyone can press Rescue when the loan nears the line.",
};

export const viewport: Viewport = { width: "device-width", initialScale: 1, themeColor: BROWSER_THEME_COLOR };

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" className={`${prose.variable} ${mono.variable}`}>
      <body>
        <WalletProvider>
          <Shell>{children}</Shell>
        </WalletProvider>
      </body>
    </html>
  );
}
