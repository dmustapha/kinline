// File: web/app/skin/page.tsx
// The review surface for the Waterline signature: every state of every harbour part, drawn by the same components the
// product uses, plus the full token swatches. Off the user path. Specimen values are labelled: the board uses the read
// at block 12,275,755 from the proposal; the money rope and the tape are recorded from our own TEAM loan.
import type { ReactNode } from "react";
import { Cleat, Float, HandHold, Harbour, MoneyRope, Rope, Tape, describeBoard, describeLoan } from "@/components/harbour";
import { Replay } from "./Replay";
import type { HoldState, LoanFloat, RopeState, TapeEntry, WaterScale } from "@/components/harbour";

export const metadata = { title: "Style sheet - Kinline" };

/** Full-length specimen address from the short form the proposal printed (only the short form is ever shown). */
const addr = (head: string, tail: string) => `${head}${"0".repeat(32)}${tail}`;

const BOARD: LoanFloat[] = [
  { address: addr("0x8cda", "8300"), hf: 1.13, rope: "none" },
  { address: addr("0x67f6", "dc83"), hf: 1.39, rope: "none" },
  { address: addr("0x2d0a", "e6e6"), hf: 2.32, rope: "none" },
  { address: addr("0x5ba6", "db3b"), hf: 40.2, rope: "none" },
  { address: addr("0x7c11", "0f0a"), hf: 461.7, rope: "none" },
];

const ZONES: { hf: number | null; name: string; when: string }[] = [
  { hf: null, name: "unread", when: "No trustworthy reading: dashed outline, no number." },
  { hf: 0.94, name: "underwater", when: "Under 1.0: lists -18 degrees, half under the water, dashed ring." },
  { hf: 1.13, name: "under the line", when: "1.0 to 1.25: lists -10 degrees, lamp spot, clearance to the water." },
  { hf: 1.39, name: "near", when: "1.25 to 1.5: upright, amber, a guide to the water." },
  { hf: 2.32, name: "safe", when: "1.5 to 3: upright, green, compressed above the break." },
  { hf: 40.2, name: "far above", when: "Over 3: rests on the shelf, value only, not to scale." },
];

const ROPES: { state: RopeState; name: string; when: string; left?: string }[] = [
  { state: "none", name: "none", when: "Empty dashed cleat and a dotted guide." },
  { state: "pending", name: "pending (slack)", when: "Tied on, waiting to activate: a slack bow.", left: "0.08" },
  { state: "active", name: "active (taut)", when: "Activated: straight and twisted.", left: "0.08" },
  { state: "spent", name: "spent (shortened)", when: "A rescue spent part: taut, short of the float.", left: "0.032078" },
  { state: "expired", name: "expired (frayed)", when: "Past expiry: slack and frayed at the float." },
  { state: "released", name: "released (coiled)", when: "Went home: coiled on the pier, no line." },
];

const HOLDS: { state: HoldState; name: string; when: string; f?: number }[] = [
  { state: "lit", name: "lit", when: "Pledge active, under the line, the rehearsal of this exact press passed." },
  { state: "cooldown", name: "cooldown, 1 minute in", when: "A rescue just happened; the arc is the true elapsed share.", f: 1 / 60 },
  { state: "cooldown", name: "cooldown, 45 minutes in", when: "Static arc, recomputed by the page each minute.", f: 0.75 },
  { state: "dark", name: "dark", when: "Nothing to press: healthy, no pledge, or the rehearsal refused." },
];

const TX = {
  borrow: "0x18fd4d6b5fddd8ab1761fb71c3ee994d44c3943f6b8bb2b1166f4b821f5b011d",
  pledge: "0x27b02b8cbe96c257c95e1ae3a9e4d55e44c4f780eacbc92f835e145a4de3b9d7",
  activate: "0xba4656702fe79f776947f68204aac2565a29a85e491779c7e539953aaf53e4c0",
  rescue: "0xb78138a7ac3e76f5aab992fd51ef1b9bed77a57b4aa1f9c0b6e0e3054563e86a",
  repay: "0xdcb5160db3d8c1e5b5388c8028cd781030e7208ea5d9f182416020218d04a85a",
  release: "0x250c4af53af8e4d9c75f06630f0bf01a3359f2843f62e83cfedd77e3ef697ad4",
};

const TAPE: TapeEntry[] = [
  { block: 12261275, kind: "borrowed", lines: ["Borrowed about 0.214", "against 3 QIE"], tx: TX.borrow },
  { block: 12261290, kind: "pledged", lines: ["Pledged 0.08"], stamp: { text: "TEAM backer", tone: "sodium" }, tx: TX.pledge },
  { block: 12261293, kind: "activated", lines: ["Activated", "QIELend reported debt"], tx: TX.activate },
  { block: 12262350, kind: "rescued", lines: ["Rescued 0.04564", "tip 0.002282", "1.18 to 1.50"], stamp: { text: "code 0", tone: "emerald" }, tx: TX.rescue, highlight: true },
  { block: 12262356, kind: "refused", lines: ["Press refused"], stamp: { text: "Cooldown", tone: "garnet" }, recorded: true },
  { block: 12263437, kind: "refused", lines: ["Press refused"], stamp: { text: "Healthy 1.50", tone: "garnet" }, recorded: true },
  { block: 12263451, kind: "repaid", lines: ["Repaid in full"], tx: TX.repay },
  { block: 12263460, kind: "released", lines: ["Released 0.032078", "to the backer"], stamp: { text: "home", tone: "emerald" }, tx: TX.release },
];

const SWATCH_GROUPS: { title: string; items: [string, string][] }[] = [
  { title: "Planes, darkest to lifted", items: [["deep", "bg-deep"], ["well", "bg-well"], ["ground", "bg-ground"], ["sheet", "bg-sheet"], ["plate", "bg-plate"], ["line", "bg-line"], ["line-strong", "bg-line-strong"]] },
  { title: "Words", items: [["text", "bg-text"], ["dim", "bg-dim"], ["faint", "bg-faint"], ["foam (the water line)", "bg-foam"]] },
  { title: "Signals", items: [["sodium (the lamp, the rope)", "bg-sodium"], ["sodium-bright", "bg-sodium-bright"], ["sodium-deep", "bg-sodium-deep"], ["on-sodium", "bg-on-sodium"], ["garnet (refused, under the line)", "bg-garnet"], ["garnet-rule (the 1.25 line)", "bg-garnet-rule"], ["emerald (target, home)", "bg-emerald"], ["sapphire (information)", "bg-sapphire"]] },
  { title: "Harbour materials, drawing only", items: [["buoy-red", "bg-buoy-red"], ["buoy-red-edge", "bg-buoy-red-edge"], ["buoy-amber", "bg-buoy-amber"], ["buoy-amber-edge", "bg-buoy-amber-edge"], ["buoy-green", "bg-buoy-green"], ["buoy-green-edge", "bg-buoy-green-edge"], ["pile", "bg-pile"], ["pile-edge", "bg-pile-edge"], ["pier", "bg-pier"], ["cleat", "bg-cleat"], ["rope", "bg-rope"], ["rope-twist", "bg-rope-twist"], ["rope-shade", "bg-rope-shade"], ["strand-home", "bg-strand-home"], ["strand-home-shade", "bg-strand-home-shade"]] },
];

/** A narrow slice of harbour for one specimen: pier at 30, rules, water at 250. */
const SLICE: WaterScale = { waterY: 250, unit: 300, breakY: 62, compressedTopY: 70, shelfY: 56 };

function Slice({ label, children }: { label: string; children: ReactNode }) {
  return (
    <svg viewBox="0 0 180 300" role="img" aria-label={label} className="block h-auto w-full">
      <rect x="0" y="24" width="180" height="10" rx="2" className="fill-pier stroke-line" />
      <path d={`M0 ${250 - 0.5 * 300}H180`} className="stroke-emerald" strokeOpacity=".5" />
      <path d={`M0 ${250 - 0.25 * 300}H180`} className="stroke-garnet-rule" strokeOpacity=".7" />
      <path d="M0 250 C30 246 60 254 90 250 S150 246 180 250 V300 H0Z" className="fill-deep" fillOpacity=".7" />
      <path d="M0 250 C30 246 60 254 90 250 S150 246 180 250" fill="none" className="stroke-foam" strokeOpacity=".6" />
      {children}
    </svg>
  );
}

function Specimen({ name, when, children }: { name: string; when: string; children: ReactNode }) {
  return (
    <figure className="flex flex-col">
      <div className="ground-harbour px-3 pt-2">{children}</div>
      <figcaption className="mt-3 px-1">
        <span className="block text-sm font-semibold text-text">{name}</span>
        <span className="block text-xs text-dim">{when}</span>
      </figcaption>
    </figure>
  );
}

function Section({ title, lede, children }: { title: string; lede: string; children: ReactNode }) {
  return (
    <section className="border-t border-line pt-14">
      <div className="mb-8 grid gap-3 md:grid-cols-12">
        <h2 className="text-3xl font-semibold text-text md:col-span-5">{title}</h2>
        <p className="text-base text-dim md:col-span-6 md:col-start-7">{lede}</p>
      </div>
      {children}
    </section>
  );
}

const ROPE_FLOAT = 1.39;

const LOAN_MAIN: { name: string; loan: LoanFloat }[] = [
  { name: "No backer", loan: { address: addr("0x8cda", "8300"), hf: 1.13, rope: "none" } },
  { name: "Backed, Rescue lit", loan: { address: addr("0x8cda", "8300"), hf: 1.13, rope: "active", hold: "lit", pledgeLeft: "0.08" } },
];

const LOAN_MORE: { name: string; loan: LoanFloat }[] = [
  { name: "Near, pledge waiting", loan: { address: addr("0x67f6", "dc83"), hf: 1.39, rope: "pending", pledgeLeft: "0.10" } },
  { name: "Rescued, cooling down", loan: { address: addr("0x85dc", "47df"), hf: 1.5, rope: "spent", hold: "cooldown", cooldownFraction: 1 / 60, pledgeLeft: "0.032078" } },
  { name: "Under the water", loan: { address: addr("0x9a11", "0c2e"), hf: 0.94, rope: "expired" } },
  { name: "No reading", loan: { address: addr("0x2d0a", "e6e6"), hf: null, rope: "none" } },
];

export default function SkinPage() {
  const ropeTop = 250 - (ROPE_FLOAT - 1) * 300 - 23 - 4.6 - 1.3;
  return (
    <div className="space-y-16 pb-10">
      <header className="pt-4">
        <p className="text-sm text-faint">Style sheet</p>
        <h1 className="mt-2 max-w-3xl text-display font-semibold text-text">Every part of the harbour, in every state.</h1>
        <p className="mt-5 max-w-2xl text-lg text-dim">The review surface for the Waterline drawing. Every part below is the component the product draws with, given fixed props. Nothing here is a live loan.</p>
      </header>

      <Section title="The board" lede="Every open loan on one harbour, lowest health on the left. Specimen: the five loans read from the chain at block 12,275,755 for the proposal. Higher means further from the water.">
        <div className="ground-harbour p-6 md:p-10"><Replay><Harbour mode="board" loans={BOARD} label={describeBoard(BOARD)} settle /></Replay></div>
      </Section>

      <Section title="One loan, full size" lede="The loan page drawing, in each state it can be in. These are illustrative states drawn from fixed props, not recorded moments.">
        <div className="grid gap-8 lg:grid-cols-2">
          {LOAN_MAIN.map((sp) => (
            <Specimen key={sp.name} name={sp.name} when={describeLoan(sp.loan)}>
              <Harbour mode="loan" loans={[sp.loan]} label={describeLoan(sp.loan)} />
            </Specimen>
          ))}
        </div>
        <div className="mt-10 grid grid-cols-2 gap-6 lg:grid-cols-4">
          {LOAN_MORE.map((sp) => (
            <Specimen key={sp.name} name={sp.name} when={describeLoan(sp.loan)}>
              <Harbour mode="loan" loans={[sp.loan]} label={describeLoan(sp.loan)} />
            </Specimen>
          ))}
        </div>
      </Section>

      <Section title="The float, by zone" lede="Height is health. Colour, tilt, ring and the marks under it are decided by the zone, never by the caller, so colour is never the only signal.">
        <div className="grid grid-cols-2 gap-6 md:grid-cols-3 xl:grid-cols-6">
          {ZONES.map((z) => (
            <Specimen key={z.name} name={z.name} when={z.when}>
              <Slice label={`A float ${z.name}${z.hf === null ? "" : ` at ${z.hf}`}.`}>
                <Float hf={z.hf} x={70} scale={SLICE} />
              </Slice>
            </Specimen>
          ))}
        </div>
      </Section>

      <Section title="The rope, by pledge" lede="One rope from one backer to one loan. Shape carries the state: slack, taut, shortened, frayed or coiled.">
        <div className="grid grid-cols-2 gap-6 md:grid-cols-3 xl:grid-cols-6">
          {ROPES.map((r) => (
            <Specimen key={r.state} name={r.name} when={r.when}>
              <Slice label={`A rope, ${r.name}.`}>
                <Cleat x={70} y={29} tied={r.state !== "none" && r.state !== "released"} />
                <Rope state={r.state} x={70} pierY={29} floatY={ropeTop} pledgeLeft={r.left} />
                <Float hf={ROPE_FLOAT} x={70} scale={SLICE} showValue={false} marks={false} />
              </Slice>
            </Specimen>
          ))}
        </div>
      </Section>

      <Section title="The hand-hold" lede="Rescue, on the rope. Lit breathes three times and stops. The cooldown arc is static at its true share, so reduced motion shows the same truth.">
        <div className="grid grid-cols-2 gap-6 md:grid-cols-4">
          {HOLDS.map((h) => (
            <Specimen key={h.name} name={h.name} when={h.when}>
              <svg viewBox="0 0 200 120" role="img" aria-label={`The Rescue hand-hold, ${h.name}.`} className="block h-auto w-full">
                <path d="M60 0V120" className="stroke-rope" strokeWidth="4" />
                <HandHold state={h.state} cx={60} cy={60} r={31} label cooldownFraction={h.f} />
                <HandHold state={h.state} cx={150} cy={60} r={17} cooldownFraction={h.f} />
              </svg>
            </Specimen>
          ))}
        </div>
      </Section>

      <Section title="Where a pledge went" lede="Recorded from our own TEAM loan at the blocks shown: 0.08 split into 0.04564 repaid, a 0.002282 tip and 0.032078 home. Strand widths are proportional. It plays once when it comes into view.">
        <div className="ground-deck overflow-hidden rounded-3xl p-6 md:p-10">
          <div className="relative rounded-2xl border border-line bg-sheet p-8 shadow-lift">
            <MoneyRope pledge="0.08" repaid="0.04564" tip="0.002282" home="0.032078" hfBefore={1.18} hfAfter={1.5}
              label="A 0.08 pledge splits into 0.04564 repaid into the loan, a 0.002282 tip, and 0.032078 returned to the backer; health went from 1.18 to 1.50." />
          </div>
        </div>
      </Section>

      <Section title="The tape" lede="Every event for one loan, from chain logs, with its block and transaction. Recorded from our own TEAM loan at the blocks shown. The empty state waits for the first pledge.">
        <div className="grid gap-10 md:grid-cols-12">
          <div className="md:col-span-4"><Tape entries={TAPE} closed /></div>
          <div className="md:col-span-7 md:col-start-6"><Tape entries={[]} /></div>
        </div>
      </Section>

      <Section title="Colour" lede="Every value comes from one theme file. Harbour materials are for the drawing only and never carry words.">
        <div className="space-y-8">
          {SWATCH_GROUPS.map((g) => (
            <div key={g.title}>
              <h3 className="mb-3 text-sm font-semibold text-dim">{g.title}</h3>
              <ul className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-8">
                {g.items.map(([name, cls]) => (
                  <li key={name} className="text-xs text-dim">
                    <span aria-hidden="true" className={`mb-2 block h-14 rounded-xl border border-line-strong ${cls}`} />
                    {name}
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </Section>
    </div>
  );
}
