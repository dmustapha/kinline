// File: web/app/layout.tsx
import type { Metadata, Viewport } from "next";
import { DM_Mono, Newsreader } from "next/font/google";
import type { ReactNode } from "react";
import "./globals.css";
import { Shell } from "@/components/Shell";
import { WalletProvider } from "@/components/WalletProvider";
import { BROWSER_THEME_COLOR } from "@/lib/brand";

// One prose family (Newsreader, variable weight; the optical-size axis is left out to keep the font under 80 KB on phones) and one mono for numbers, hashes and addresses only.
// next/font self-hosts the files at build time: no request leaves the site at runtime.
const prose = Newsreader({ subsets: ["latin"], variable: "--font-newsreader", display: "swap" });
const mono = DM_Mono({ subsets: ["latin"], weight: ["400"], variable: "--font-dm-mono", display: "swap" });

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
