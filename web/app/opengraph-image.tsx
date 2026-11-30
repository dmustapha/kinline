// File: web/app/opengraph-image.tsx
// The share image: the Tag K mark and the product sentence over the waterline rules and three floats at their real heights. Rendered at build time by next/og; no runtime request.
import { ImageResponse } from "next/og";
import { SHARE_COLORS as C } from "@/lib/brand";

export const alt = "Kinline: a backer's pledge that can only repay one QIELend loan";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function OpengraphImage() {
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", justifyContent: "space-between", padding: 72, background: C.ink, color: C.text }}>
        <div style={{ display: "flex", alignItems: "center", gap: 18, fontSize: 38, color: C.text }}>
          <svg width="64" height="64" viewBox="0 0 64 64">
            <path d="M29.5 37 L45.5 12" stroke={C.amber} strokeWidth="4.4" strokeLinecap="round" fill="none" />
            <rect x="15" y="11" width="8" height="42" rx="1.5" fill={C.text} />
            <g transform="translate(29.5 37) rotate(45)">
              <path d="M0 -6.5 H19 a3 3 0 0 1 3 3 V3.5 a3 3 0 0 1 -3 3 H0 a6.5 6.5 0 0 1 0 -13 Z" fill={C.amber} stroke={C.ink} strokeWidth="3.6" />
              <path d="M0 -6.5 H19 a3 3 0 0 1 3 3 V3.5 a3 3 0 0 1 -3 3 H0 a6.5 6.5 0 0 1 0 -13 Z" fill={C.amber} />
            </g>
            <circle cx="29.5" cy="37" r="3.4" fill="none" stroke={C.text} strokeWidth="1.6" />
          </svg>
          Kinline
        </div>
        <div style={{ display: "flex", fontSize: 58, lineHeight: 1.15, maxWidth: 980 }}>A backer&apos;s pledge that can only repay one QIELend loan, pressed by anyone when the loan nears the line.</div>
        <svg width="1056" height="150" viewBox="0 0 1056 150">
          <line x1="0" x2="1056" y1="44" y2="44" stroke={C.emerald} strokeWidth="2" />
          <line x1="0" x2="1056" y1="52" y2="52" stroke={C.emerald} strokeWidth="2" />
          <line x1="0" x2="1056" y1="112" y2="112" stroke={C.garnet} strokeWidth="2" />
          <rect x="140" y="62" width="30" height="46" rx="15" fill={C.amber} /><rect x="520" y="6" width="30" height="46" rx="15" fill={C.emerald} /><rect x="860" y="86" width="30" height="46" rx="15" fill={C.garnet} />
        </svg>
      </div>
    ),
    size,
  );
}
