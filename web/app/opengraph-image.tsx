// File: web/app/opengraph-image.tsx
// The share image: the Ledger Line at rest (the loan lifted from the single garnet rule onto the settled double rule) under
// the product sentence. Rendered at build time by next/og; no runtime request.
import { ImageResponse } from "next/og";
import { SHARE_COLORS as C } from "@/lib/brand";

export const alt = "Kinline: a backer's pledge that can only repay one QIELend loan";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function OpengraphImage() {
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", justifyContent: "space-between", padding: 72, background: C.ink, color: C.text }}>
        <div style={{ display: "flex", fontSize: 34, color: C.amber }}>Kinline</div>
        <div style={{ display: "flex", fontSize: 58, lineHeight: 1.15, maxWidth: 980 }}>A backer&apos;s pledge that can only repay one QIELend loan, pressed by anyone when the loan nears the line.</div>
        <svg width="1056" height="150" viewBox="0 0 1056 150">
          <line x1="0" x2="1056" y1="44" y2="44" stroke={C.emerald} strokeWidth="2" />
          <line x1="0" x2="1056" y1="52" y2="52" stroke={C.emerald} strokeWidth="2" />
          <line x1="0" x2="1056" y1="112" y2="112" stroke={C.garnet} strokeWidth="2" />
          <path d="M0 20 C200 40 380 100 560 126 L576 126 L576 48 C700 50 860 44 1056 42" fill="none" stroke={C.amber} strokeWidth="5" strokeLinecap="round" />
          <circle cx="576" cy="48" r="9" fill={C.amber} />
        </svg>
      </div>
    ),
    size,
  );
}
