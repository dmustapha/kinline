// File: web/app/layout.tsx
import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import "./globals.css";
import { Shell } from "@/components/Shell";
import { WalletProvider } from "@/components/WalletProvider";

export const metadata: Metadata = {
  title: "Kinline: a relative's pledge that can only repay your QIELend loan",
  description: "A named relative locks a small pledge that can only repay one person's QIELend dollar loan. Anyone can press Rescue when the loan nears the line.",
};

export const viewport: Viewport = { width: "device-width", initialScale: 1, themeColor: "#0c0b09" };

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body>
        <WalletProvider>
          <Shell>{children}</Shell>
        </WalletProvider>
      </body>
    </html>
  );
}
