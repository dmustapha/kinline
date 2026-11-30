// File: web/components/loan/RecordedFrames.tsx
// "Every state this page can show": three frames of our own TEAM loan (armed, refused, released), drawn with the same
// float, rope and hand-hold as the live object, at the true heights of the recorded readings. Clearly labelled recorded.
"use client";

import { useId } from "react";
import { Float, HandHold, Rope, yFor, type WaterScale } from "@/components/harbour";
import { explorerTx } from "@/lib/chain";
import { RECORDED_LABEL, recordedSet } from "./recorded";

/** A small harbour: water at y 250, the 1.25 line at 175, the 1.5 target at 100 (same proportions as the loan frame). */
const FRAME: WaterScale = { waterY: 250, unit: 300, breakY: 40, compressedTopY: 40, shelfY: 30 };
const X = 170;
const PIER_Y = 22;

function Scene({ children, label }: { children: React.ReactNode; label: string }) {
  const id = useId().replace(/:/g, "");
  const wave = `M16 ${FRAME.waterY} C76 ${FRAME.waterY - 6} 136 ${FRAME.waterY + 6} 196 ${FRAME.waterY} S316 ${FRAME.waterY - 6} 384 ${FRAME.waterY}`;
  const line = yFor(1.25, FRAME);
  const target = yFor(1.5, FRAME);
  return (
    <svg viewBox="0 0 400 300" className="block h-auto w-full" role="img" aria-label={label}>
      <defs><linearGradient id={`fw${id}`} x1="0" y1="0" x2="0" y2="1"><stop offset="0" className="hb-stop-water" /><stop offset="1" className="hb-stop-water-end" /></linearGradient></defs>
      <rect x="16" y={PIER_Y - 5} width="368" height="10" rx="2" className="fill-pier stroke-line" />
      <path d={`M16 ${target - 2}H384M16 ${target + 2}H384`} className="stroke-emerald" strokeOpacity=".75" strokeWidth="1.1" />
      <path d={`M16 ${line}H384`} className="stroke-garnet-rule" strokeWidth="6" opacity=".12" />
      <path d={`M16 ${line}H384`} className="stroke-garnet-rule" strokeWidth="1.5" />
      <text x="380" y={target - 8} textAnchor="end" className="hb-label fill-emerald" fontSize="12">1.5</text>
      <text x="380" y={line - 8} textAnchor="end" className="hb-label fill-garnet" fontSize="12">1.25</text>
      <path d={`${wave} V300 H16Z`} fill={`url(#fw${id})`} />
      <path d={wave} fill="none" className="stroke-foam" strokeOpacity=".5" strokeWidth="1.2" />
      {children}
    </svg>
  );
}

function Frame({ when, children, scene }: { when: React.ReactNode; children: React.ReactNode; scene: React.ReactNode }) {
  return (
    <li className="flex flex-col border-line max-md:border-b md:border-l md:first:border-l-0">
      <div className="ground-harbour m-3 mb-0 rounded-2xl px-3 pt-3">{scene}</div>
      <div className="flex flex-1 flex-col px-6.5 pb-7 pt-5">
        <p className="text-xs text-faint">{when}</p>
        <div className="mt-2 flex-1 text-base text-text">{children}</div>
      </div>
    </li>
  );
}

const num = (n: number) => n.toLocaleString("en-US");

export function RecordedFrames() {
  const rec = recordedSet();
  if (!rec) return null;
  const armedY = yFor(rec.armed.hf, FRAME);
  const afterY = yFor(rec.refused.hfAfter, FRAME);
  return (
    <section aria-labelledby="frames-title" className="mt-28">
      <h2 id="frames-title" className="max-w-xl text-3xl text-text">What this page looks like when a pledge is tied on.</h2>
      <p className="mt-3.5 max-w-prose text-dim">{RECORDED_LABEL}. Every number below was read from the chain at that block. None of this is the loan above.</p>
      <ol className="sheet mt-10 grid overflow-hidden p-0 shadow-lift md:grid-cols-3">
        <Frame when={<>Armed, block <span className="num">{num(rec.armed.block)}</span> (recorded)</>}
          scene={<Scene label={`Recorded: the pledge of ${rec.armed.pledge} tied on, Rescue lit, the loan at ${rec.armed.hf.toFixed(2)} under the 1.25 line.`}>
            <circle cx={X} cy={PIER_Y} r="8" className="fill-sodium" />
            <Rope state="active" x={X} pierY={PIER_Y} floatY={armedY - 30} />
            <HandHold state="lit" cx={X} cy={(PIER_Y + armedY) / 2 - 6} r={17} />
            <text x={X + 30} y={(PIER_Y + armedY) / 2 - 10} className="hb-label fill-sodium" fontSize="13" fontWeight="600">Rescue is lit</text>
            <text x={X + 30} y={(PIER_Y + armedY) / 2 + 8} className="hb-num fill-dim" fontSize="12">{`pledge ${rec.armed.pledge}`}</text>
            <Float hf={rec.armed.hf} x={X} scale={FRAME} showValue />
          </Scene>}>
          <p>Repay about {rec.armed.repaid} to move health from {rec.armed.hf.toFixed(2)} to 1.5. Your tip: {rec.armed.tip}. QIELend must answer yes or the whole press is undone.</p>
        </Frame>
        <Frame when={<>Refused, block <span className="num">{num(rec.refused.cooldownBlock)}</span>, then <span className="num">{num(rec.refused.healthyBlock)}</span> (recorded)</>}
          scene={<Scene label={`Recorded: after the rescue the loan sits at about ${rec.refused.hfAfter.toFixed(2)}, the hand-hold cooling down, ${rec.refused.left} of the pledge left.`}>
            <circle cx={X} cy={PIER_Y} r="8" className="fill-sodium" />
            <Rope state="spent" x={X} pierY={PIER_Y} floatY={afterY - 30} />
            <HandHold state="cooldown" cx={X} cy={PIER_Y + 24} r={11} cooldownFraction={0.03} />
            <text x={X + 30} y={PIER_Y + 22} className="hb-label fill-dim" fontSize="13" fontWeight="600">Cooling down</text>
            <text x={X + 30} y={PIER_Y + 39} className="hb-num fill-dim" fontSize="12">{`left ${rec.refused.left}`}</text>
            <Float hf={rec.refused.hfAfter} x={X} scale={FRAME} showValue={false} />
            <text x={X + 28} y={afterY + 24} className="hb-num fill-emerald" fontSize="18">{`about ${rec.refused.hfAfter.toFixed(2)}`}</text>
          </Scene>}>
          <p>{rec.refused.cooldownText} An hour later: {rec.refused.healthyText}</p>
        </Frame>
        <Frame when={<>Released, block <span className="num">{num(rec.released.block)}</span> (recorded)</>}
          scene={<Scene label={`Recorded: the loan repaid in full and ${rec.released.home} of the pledge coiled back on the pier, gone home to the backer.`}>
            <circle cx={X} cy={PIER_Y} r="8" className="fill-ground stroke-cleat" strokeWidth="1.4" strokeDasharray="2.5 3" />
            <g className="stroke-strand-home" fill="none" strokeWidth="3"><ellipse cx="76" cy={PIER_Y + 28} rx="20" ry="7" /><ellipse cx="76" cy={PIER_Y + 22} rx="16" ry="6" /></g>
            <text x="106" y={PIER_Y + 30} className="hb-label fill-emerald" fontSize="13" fontWeight="600">{`${rec.released.home} went home`}</text>
            <rect x={X - 14} y={yFor(1.5, FRAME) + 24} width="28" height="42" rx="14" fill="none" className="stroke-line-strong" strokeDasharray="3 4" />
            <text x={X + 28} y={yFor(1.5, FRAME) + 50} className="hb-label fill-dim" fontSize="14">loan repaid in full</text>
          </Scene>}>
          <p>The loan was repaid, so the rest of the pledge went home to the backer. Record: rescued once, released once.</p>
          <a href={explorerTx(rec.released.tx)} target="_blank" rel="noreferrer" className="chip mt-4 min-h-11 border-emerald text-emerald no-underline">{`Receipt ${rec.released.tx.slice(0, 6)}...${rec.released.tx.slice(-4)}`}</a>
        </Frame>
      </ol>
    </section>
  );
}
