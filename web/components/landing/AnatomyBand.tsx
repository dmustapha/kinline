// File: web/components/landing/AnatomyBand.tsx
// Band 3, "Three people, one rope": ONE float, ONE rope, ONE hand-hold, annotated where each person touches it, with
// what each can do, what the vault never lets them do, and their door. Centered over a recessed ripple well.
import Link from "next/link";
import type { CSSProperties, ReactNode } from "react";
import { Cleat, Float, HandHold, Rope, type WaterScale } from "@/components/harbour";
import { Wrap } from "@/components/Shell";
import { TARGET_HF, TRIGGER_HF } from "@/lib/config";

/** The anatomy drawing's own scale: water at 420, the rescue line at 330, the target at 240 (viewBox 0 0 440 520). */
const S: WaterScale = { waterY: 420, unit: 360, breakY: 120, compressedTopY: 130, shelfY: 100 };
const X = 220;
const PIER = 30;
const HF = 1.4;
const FLOAT_Y = S.waterY - (HF - 1) * S.unit;
const HOLD_Y = 132;
/** Where each annotation's leader meets the drawing (viewBox y): over the pier, at the hand-hold, at the float. */
const LEAD = { backer: 12, anyone: HOLD_Y, borrower: FLOAT_Y };
const pct = (y: number) => `calc(${((y / 520) * 100).toFixed(1)}% - 16px)`;
const WAVE = (y: number) => `M0 ${y} C70 ${y - 8} 140 ${y + 8} 220 ${y} S370 ${y - 8} 440 ${y}`;

function Drawing() {
  const lineY = S.waterY - (TRIGGER_HF - 1) * S.unit;
  const targetY = S.waterY - (TARGET_HF - 1) * S.unit;
  return (
    <svg viewBox="0 0 440 520" className="mx-auto block h-auto w-full max-w-md lg:max-w-none" role="img"
      aria-label="One loan drawn as a float above the water. A backer's rope runs from the pier down to it, and on the rope sits the Rescue hand-hold anyone can pull.">
      <defs>
        <linearGradient id="anatomy-pile" x1="0" x2="1"><stop offset="0" className="hb-stop-pile-edge" /><stop offset=".5" className="hb-stop-pile" /><stop offset="1" className="hb-stop-pile-edge" /></linearGradient>
        <linearGradient id="anatomy-water" x1="0" y1="0" x2="0" y2="1"><stop offset="0" className="hb-stop-water" /><stop offset="1" className="hb-stop-water-end" /></linearGradient>
      </defs>
      <rect x="44" y={PIER - 6} width="14" height="470" fill="url(#anatomy-pile)" />
      <rect x="382" y={PIER - 6} width="14" height="470" fill="url(#anatomy-pile)" />
      <rect x="36" y={PIER - 8} width="368" height="12" rx="3" className="fill-pier stroke-line" />
      <path d={`M60 ${targetY - 2}H380M60 ${targetY + 2}H380`} className="stroke-emerald" strokeWidth="1.1" />
      <path d={`M60 ${lineY}H380`} className="stroke-garnet-rule" strokeWidth="7" opacity=".12" />
      <path d={`M60 ${lineY}H380`} className="stroke-garnet-rule" strokeWidth="1.6" />
      <text x="378" y={targetY - 9} textAnchor="end" className="hb-label fill-emerald" fontSize="13">{TARGET_HF} target</text>
      <text x="378" y={lineY - 9} textAnchor="end" className="hb-label fill-garnet" fontSize="13" fontWeight="600">{TRIGGER_HF} rescue line</text>
      <path d={`${WAVE(S.waterY)} V520 H0Z`} fill="url(#anatomy-water)" />
      <path d={WAVE(S.waterY)} fill="none" className="stroke-foam" strokeOpacity=".55" strokeWidth="1.2" />
      <g fill="none" className="stroke-sodium"><path d={WAVE(S.waterY + 24)} strokeOpacity=".14" /><path d={WAVE(S.waterY + 50)} strokeOpacity=".08" /></g>
      <text x="378" y={S.waterY + 26} textAnchor="end" className="hb-label fill-foam" fontSize="13">1.0 the water</text>
      <Cleat x={X} y={PIER - 2} tied r={9} />
      <Rope state="active" x={X} pierY={PIER - 2} floatY={FLOAT_Y - 54} />
      <HandHold state="lit" cx={X} cy={HOLD_Y} r={31} label />
      <Float hf={HF} x={X} scale={S} size="loan" showValue={false} />
      <g aria-hidden="true" className="hidden lg:inline" fill="none">
        <path d={`M0 ${LEAD.backer}H186L${X - 11} ${PIER - 4}`} className="stroke-sodium" strokeOpacity=".55" strokeDasharray="2 3" />
        <path d={`M440 ${LEAD.anyone}H${X + 44}`} className="stroke-sodium" strokeOpacity=".55" strokeDasharray="2 3" />
        <path d={`M0 ${LEAD.borrower}H${X - 30}`} className="stroke-sodium" strokeOpacity=".55" strokeDasharray="2 3" />
        <circle cx={X + 41} cy={LEAD.anyone} r="3" className="fill-sodium" />
        <circle cx={X - 28} cy={LEAD.borrower} r="3" className="fill-sodium" />
      </g>
    </svg>
  );
}

function Who({ title, does, never, door, href, side, anchor }: { title: string; does: string; never: string; door: string; href: string; side: "left" | "right"; anchor: number }) {
  const right = side === "right";
  return (
    <div style={{ "--anchor": pct(anchor) } as CSSProperties}
      className={`relative border-l-2 border-line-strong py-1 pl-5 lg:absolute lg:inset-x-0 lg:top-(--anchor) ${right ? "lg:border-l-0 lg:border-r-2 lg:pl-0 lg:pr-7 lg:text-right" : "lg:pl-7"}`}>
      <span aria-hidden="true" className={`absolute top-4 hidden h-px w-8 border-t border-dashed border-sodium opacity-55 lg:block ${right ? "-left-8" : "-right-8"}`} />
      <h3 className="text-xl font-semibold tracking-tight text-text">{title}</h3>
      <p className="mt-2 text-base text-dim">{does}</p>
      <p className="mt-2 text-base text-text"><span className="font-semibold text-garnet">Never:</span> {never}</p>
      <Link href={href} className="mt-1 inline-flex min-h-11 items-center font-medium no-underline">{door} <span aria-hidden="true" className="ml-1.5">&rarr;</span></Link>
    </div>
  );
}

export function AnatomyBand({ letter }: { letter: ReactNode }) {
  return (
    <section aria-labelledby="people-title" className="ground-ripple py-28 lg:py-32">
      <Wrap>
        <div className="mx-auto max-w-2xl text-center">
          <h2 id="people-title" className="text-3xl font-semibold tracking-head text-text">Three people, one rope.</h2>
          <p className="mx-auto mt-4 max-w-prose text-base text-dim">Each of them can do one thing, and each has one thing the vault will never let them do.</p>
        </div>
        <div className="mt-14 grid gap-10 lg:grid-cols-12 lg:gap-8">
          <div className="relative grid gap-12 lg:col-span-4 lg:block">
            <Who side="left" title="The backer ties on" does="Puts aside a gift for one borrower's loan, in dollars or plain QIE." never="the pledge cannot be sent anywhere else. What is not spent comes back." door="Back someone" href="/loans?filter=backable" anchor={LEAD.backer} />
            <Who side="left" title="The borrower floats" does="Borrows dollars on QIELend and keeps their QIE." never="their QIE does not go to Kinline. It stays in their own QIELend position." door="Borrow against QIE" href="/app/borrow" anchor={LEAD.borrower} />
          </div>
          <div className="order-first lg:order-none lg:col-span-4"><Drawing /></div>
          <div className="relative lg:col-span-4">
            <Who side="right" anchor={LEAD.anyone} title="Anyone pulls" does={`When the loan is under ${TRIGGER_HF} and a pledge is tied on, any wallet can press Rescue and keep a 5 percent tip. QIELend must answer yes, or the whole press is undone.`} never="no one can press while the loan is above the line, or twice within an hour." door="Press Rescue on a loan near the line" href="/loans" />
          </div>
        </div>
        {letter}
      </Wrap>
    </section>
  );
}
