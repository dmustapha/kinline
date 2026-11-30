// File: web/app/opengraph-image.tsx
// The share image: the Held Float mark and the product sentence over the waterline rules and three floats at their real heights. Rendered at build time by next/og; no runtime request.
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
            <path d="M32 5V20" stroke={C.amber} strokeWidth="3.4" strokeLinecap="round" />
            <rect x="21" y="19" width="22" height="27" rx="11" fill={C.text} />
            <rect x="20" y="30.6" width="24" height="3.8" fill={C.ink} />
            <path d="M12 54H52" stroke={C.garnet} strokeWidth="3.8" strokeLinecap="round" />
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
