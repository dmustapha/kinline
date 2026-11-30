// File: web/app/skin/page.tsx
// The living style sheet: every token role and kit piece, and the Ledger Line instrument in each state it encodes.
// A design surface for judges and reviewers on its own route, never on the user path. Illustrative values only.
import { HealthGauge } from "@/components/HealthGauge";
import { LedgerMark } from "@/components/LedgerLine";
import { Button, Card, Notice, PageHead, Pill, SheetTitle, Skeleton, Stat } from "@/components/ui";

export const metadata = { title: "Style sheet - Kinline" };

const SWATCHES = [
  { name: "well", cls: "bg-well" }, { name: "ink (ground)", cls: "bg-ink" }, { name: "panel (sheet)", cls: "bg-panel" }, { name: "raised (plate)", cls: "bg-raised" },
  { name: "line", cls: "bg-line" }, { name: "line strong", cls: "bg-line-strong" }, { name: "text", cls: "bg-text" }, { name: "dim", cls: "bg-dim" }, { name: "faint", cls: "bg-faint" },
  { name: "amber (the lamp)", cls: "bg-amber" }, { name: "emerald (worked, settled)", cls: "bg-emerald" }, { name: "garnet (refused, TEAM, the line)", cls: "bg-garnet" }, { name: "sapphire (information)", cls: "bg-sapphire" },
];

const STATES = [
  { hf: 0.95, title: "Under 1.0 on the guarded price, no pledge: nothing can lift it", lift: false, pledge: null, receipt: null },
  { hf: 1.13, title: "Under the rescue line with an active pledge: the cord is taut and a rescue is allowed (dashed lift)", lift: true, pledge: { left: 0.8, active: true }, receipt: null },
  { hf: 1.39, title: "Between the line and the target, pledge waiting for activation (dashed cord)", lift: false, pledge: { left: 1, active: false }, receipt: null },
  { hf: 1.51, title: "Rescued: on the double rule, the pledge drained by what it repaid, the receipt stamped", lift: false, pledge: { left: 0.55, active: true }, receipt: "repaid 0.0456" },
];

export default function SkinPage() {
  return (
    <div className="mx-auto max-w-read space-y-8">
      <PageHead title="Style sheet" lede="The parts Kinline is built from. Every colour and size comes from one theme file; the values on the instruments below are illustrations, not live loans." />
      <Card>
        <SheetTitle>The Ledger Line, in each state</SheetTitle>
        <div className="space-y-8">
          {STATES.map((s) => (
            <div key={s.hf}>
              <p className="mb-1 text-sm text-faint">{s.title}</p>
              <HealthGauge hf={s.hf} lift={s.lift} pledge={s.pledge} receipt={s.receipt} />
            </div>
          ))}
        </div>
      </Card>
      <Card>
        <SheetTitle>Colour roles</SheetTitle>
        <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3">
          {SWATCHES.map((s) => (
            <li key={s.name} className="flex items-center gap-3 text-sm text-dim"><span aria-hidden="true" className={`size-8 shrink-0 rounded-md border border-line-strong ${s.cls}`} />{s.name}</li>
          ))}
        </ul>
      </Card>
      <Card>
        <SheetTitle>Type, stamps and controls</SheetTitle>
        <p className="text-3xl text-text">Newsreader for every word</p>
        <p className="mt-2 font-mono text-sm text-dim">DM Mono for 0.0456 QUSDC and 0x85dc...47dF only</p>
        <div className="mt-5 flex flex-wrap items-center gap-2"><Pill>neutral</Pill><Pill tone="good">Rescued</Pill><Pill tone="bad">refused</Pill><Pill tone="warn">TEAM</Pill><Pill tone="info">information</Pill></div>
        <div className="mt-5 flex flex-wrap items-center gap-3"><Button>Primary</Button><Button variant="ghost">Ghost</Button><Button disabled>Disabled</Button></div>
        <div className="mt-5"><Stat label="External" value={0} hint="a ledger line, not a stat tile" /></div>
        <div className="mt-5 space-y-3"><Notice tone="good" title="Done">Confirmed on QIE.</Notice><Notice tone="bad" title="Refused">A rescue just happened. Try again in 58 minutes.</Notice></div>
        <div className="mt-5"><Skeleton lines={2} /></div>
        <div className="mt-6 flex items-center gap-3 text-sm text-dim"><LedgerMark className="size-10" /> The mark: a dip lifted onto the settled double rule.</div>
      </Card>
    </div>
  );
}
