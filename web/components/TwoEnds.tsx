// File: web/components/TwoEnds.tsx
// The Two Ends object (proposals-v2/concept-3-*.html): two posts, one cord, and the loan hanging on it at its real health
// against the 1.5 target, the 1.25 rescue line and the 1.0 floor. The borrower's end is copper, the backer's end cream.
// With no backer the far post is empty and the other end lies on the floor. An optional ghost shows where one press took
// it. Every value is passed in from a chain read or the committed proof records; this file draws, it never decides.
import { useId } from "react";

export interface TwoEndsProps {
  /** Health now; null when there is no trustworthy reading (drawn with no number). */
  hf: number | null;
  borrower: { short: string; tag?: string | null };
  /** The backer holding the other end, or null when nobody does. */
  backer: { short: string; tag?: string | null } | null;
  pledge?: string | null;
  /** Where one press took (or would take) it: the ghost. */
  after?: number | null;
  afterLabel?: string;
  caption?: string;
  label: string;
  /** No loan hangs on the cord today (the address has no QIELend debt). */
  empty?: boolean;
}

const X0 = 110;
const X1 = 1330;
const BX = 244;
const KX = 1196;
const POST_Y = 96;
/** 1.0 at 330, 1.25 at 240, 1.5 at 150 (the concept's scale), clamped to the frame. */
const yFor = (hf: number) => Math.min(372, Math.max(120, 330 - (hf - 1) * 360));

function Weight({ hf, under }: { hf: number | null; under: boolean }) {
  const y = hf === null ? 286 : yFor(hf) + 16;
  return (
    <g>
      <circle cx="720" cy={y - 10} r="90" className={under ? "te-glow-red" : "te-glow"} />
      <circle cx="720" cy={y - 34} r="8" fill="none" className="stroke-cream" strokeWidth="2.4" />
      <g transform={`translate(720 ${y})`}>
        <rect x="-24" y="-28" width="48" height="60" rx="16" className={under ? "te-weight-red" : "te-weight"} strokeWidth="1.6" />
        <path d="M-14 -18 q14 -8 28 0" className="stroke-text" strokeOpacity=".4" strokeWidth="3" fill="none" strokeLinecap="round" />
      </g>
      {hf !== null ? <text x="760" y={y + 8} className="te-mono fill-text" fontSize="26">{hf.toFixed(2)}</text> : <text x="760" y={y + 6} className="te-sans fill-dim" fontSize="15">health not shown</text>}
    </g>
  );
}

export function TwoEnds({ hf, borrower, backer, pledge, after, afterLabel, caption, label, empty = false }: TwoEndsProps) {
  const gid = useId().replace(/:/g, "");
  const hang = (hf === null ? 286 : yFor(hf) + 16) - 34;
  const under = hf !== null && hf < 1.25;
  const ghostY = after != null ? yFor(after) : null;
  return (
    <figure role="img" aria-label={label} className="relative">
      <svg viewBox="0 0 1440 430" className="block h-auto w-full" aria-hidden="true">
        <defs>
          <linearGradient id={`post${gid}`} x1="0" x2="1"><stop offset="0" className="te-stop-post-edge" /><stop offset=".5" className="te-stop-post" /><stop offset="1" className="te-stop-post-edge" /></linearGradient>
        </defs>
        <path d={`M${X0} 150H${X1}M${X0} 155H${X1}`} className="stroke-emerald" strokeWidth="1.3" strokeOpacity=".9" />
        <path d={`M${X0} 240H${X1}`} className="stroke-garnet-rule" strokeWidth="9" opacity=".1" />
        <path d={`M${X0} 240H${X1}`} className="stroke-garnet-rule" strokeWidth="2" />
        <path d={`M${X0} 330H${X1}`} className="stroke-dim" strokeOpacity=".45" strokeDasharray="2 5" />
        <g className="te-sans" fontSize="14.5">
          <text x="1336" y="157" className="fill-emerald">1.5</text>
          <text x="1336" y="245" className="fill-garnet" fontWeight="600">1.25</text>
          <text x="1336" y="335" className="fill-dim">1.0</text>
        </g>
        <text x="1060" y="232" className="te-sans fill-garnet" fontSize="13.5">the rescue line</text>
        <text x="1060" y="352" className="te-sans fill-faint" fontSize="13">below 1.0 anyone may liquidate</text>

        <rect x={BX - 8} y="70" width="16" height="330" rx="3" fill={`url(#post${gid})`} />
        {backer ? <rect x={KX - 8} y="70" width="16" height="330" rx="3" fill={`url(#post${gid})`} />
          : <rect x={KX - 8} y="70" width="16" height="330" rx="3" fill="none" className="stroke-line-strong" strokeDasharray="4 5" />}
        <path d={`M${BX - 44} 400H${BX + 46}M${KX - 46} 400H${KX + 44}`} className="stroke-line-strong" />
        <circle cx={BX} cy={POST_Y} r="9" className="fill-ground stroke-sodium" strokeWidth="2.4" />
        {backer ? <circle cx={KX} cy={POST_Y} r="9" className="fill-ground stroke-cream" strokeWidth="2.4" />
          : <circle cx={KX} cy={POST_Y} r="9" fill="none" className="stroke-faint" strokeDasharray="2 3" />}

        {ghostY !== null ? (
          <g>
            <path d={`M${BX} ${POST_Y} C420 104 600 ${ghostY} 708 ${ghostY + 2}`} className="stroke-emerald" strokeOpacity=".45" strokeWidth="2" strokeDasharray="5 6" fill="none" />
            <path d={`M732 ${ghostY + 2} C840 ${ghostY} 1020 104 ${KX} ${POST_Y}`} className="stroke-emerald" strokeOpacity=".45" strokeWidth="2" strokeDasharray="5 6" fill="none" />
            <rect x="701" y={ghostY - 8} width="38" height="50" rx="12" fill="none" className="stroke-emerald" strokeOpacity=".7" strokeDasharray="4 4" />
            <text x="752" y={ghostY - 22} className="te-mono fill-emerald" fontSize="13">{afterLabel ?? `${after?.toFixed(2)} after one press`}</text>
          </g>
        ) : null}

        <path d={`M${BX} ${POST_Y} C420 110 600 ${hang - 16} 708 ${hang}`} className="stroke-sodium" strokeWidth="5" fill="none" strokeLinecap="round" />
        <path d={`M${BX} ${POST_Y} C420 110 600 ${hang - 16} 708 ${hang}`} className="stroke-rope-shade" strokeWidth="5" fill="none" strokeDasharray="3 7" strokeLinecap="round" />
        {backer ? (
          <g>
            <path d={`M732 ${hang} C840 ${hang - 16} 1020 110 ${KX} ${POST_Y}`} className="stroke-cream" strokeWidth="5" fill="none" strokeLinecap="round" />
            <path d={`M732 ${hang} C840 ${hang - 16} 1020 110 ${KX} ${POST_Y}`} className="stroke-cleat" strokeWidth="5" fill="none" strokeDasharray="3 7" strokeLinecap="round" />
            {pledge ? (
              <g>
                <g transform="translate(1000 160)"><ellipse rx="16" ry="11" className="fill-cream" transform="rotate(-26)" /><ellipse rx="16" ry="11" fill="none" className="stroke-cleat" strokeWidth="2" transform="rotate(-26)" /></g>
                <text x="1018" y="196" className="te-mono fill-cream" fontSize="13">{`pledge ${pledge}`}</text>
              </g>
            ) : null}
          </g>
        ) : (
          <g>
            <path d={`M732 ${hang} C760 ${hang + 50} 790 ${Math.max(hang + 60, 380)} 860 382 C940 384 980 390 1010 394 C1040 398 1030 406 1000 404`} className="stroke-cleat" strokeWidth="4" fill="none" strokeDasharray="6 6" strokeLinecap="round" />
            <text x="1040" y="410" className="te-sans fill-faint" fontSize="14" fontStyle="italic">the other end, on the floor</text>
          </g>
        )}

        {empty ? (
          <g>
            <circle cx="720" cy={hang} r="8" fill="none" className="stroke-line-strong" strokeDasharray="2 3" />
            <text x="740" y={hang + 30} className="te-sans fill-dim" fontSize="15">no loan hangs here today</text>
          </g>
        ) : <Weight hf={hf} under={under} />}

        <g className="te-sans">
          <text x={BX + 26} y="62" className="fill-sodium" fontSize="15" fontWeight="600">The borrower&apos;s end</text>
          <text x={BX + 26} y="80" className="te-mono fill-faint" fontSize="13">{`${borrower.short}${borrower.tag ? ` ${borrower.tag}` : ""}`}</text>
          <text x={KX - 26} y="62" className={backer ? "fill-cream" : "fill-dim"} fontSize="15" fontWeight="600" textAnchor="end">{backer ? "The backer's end" : "Nobody holds this end"}</text>
          {backer ? <text x={KX - 26} y="80" className="te-mono fill-faint" fontSize="13" textAnchor="end">{`${backer.short}${backer.tag ? ` ${backer.tag}` : ""}`}</text> : null}
        </g>
      </svg>
      {caption ? <figcaption className="mt-1 text-center text-sm text-dim">{caption}</figcaption> : null}
    </figure>
  );
}
