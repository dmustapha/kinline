// File: web/app/evidence/page.tsx
// The evidence room: one page a skeptic can re-derive every claim from. Six anchored bands, each its own ground:
// #third-party (deck), #census (ledger), #proof (deck), #status-truth (ripple), #recompute (lamp), #limits (drive). /census, /proof and
// /status-truth redirect here (next.config.ts).
import { headers } from "next/headers";
import { AddChainCard } from "@/components/AddChainCard";
import { Wrap } from "@/components/Shell";
import { ARMED_BORROWER } from "@/lib/config";
import { CensusBand } from "./CensusBand";
import { LimitsBand } from "./LimitsBand";
import { ProofBand } from "./ProofBand";
import { RecomputeBand } from "./RecomputeBand";
import { ThirdPartyBand } from "./ThirdPartyBand";
import { TruthBand } from "./TruthBand";
import { readCensus, rescueMoney, rescueTape } from "./data";

export const dynamic = "force-dynamic";
export const metadata = { title: "Evidence - Kinline" };

const INDEX: { id: string; title: string; line: string }[] = [
  { id: "third-party", title: "A loan not ours", line: "A real QIELend loan rescued, health 1.125 to 1.50." },
  { id: "census", title: "The count", line: "Who appears in Kinline, ours first and named." },
  { id: "proof", title: "The first rescue", line: "Where the pledge went, and every transaction." },
  { id: "status-truth", title: "What disagrees", line: "A success receipt that lent nothing." },
  { id: "recompute", title: "Recompute it", line: "One command per number." },
  { id: "limits", title: "The limits", line: "What this is not, stated plainly." },
];

function Head() {
  return (
    <section className="ground-hero">
      <div aria-hidden="true" className="grain" />
      <Wrap className="relative grid gap-12 py-20 lg:grid-cols-12 lg:gap-16 lg:py-24">
        <div className="lg:col-span-7">
          <h1 className="max-w-2xl text-display text-text">Check every claim without trusting us.</h1>
          <p className="mt-6 max-w-prose text-lg text-dim">Every number Kinline shows is read from chain logs, with the command that reads it again. Our own wallets are counted first and named. Demand today is zero, and this page says so before anything else.</p>
        </div>
        <nav aria-label="On this page" className="self-end lg:col-span-5">
          <ol className="border-t border-line-strong">
            {INDEX.map((s, i) => (
              <li key={s.id} className="border-b border-line">
                <a href={`#${s.id}`} className="group grid min-h-11 grid-cols-12 items-baseline gap-x-3 py-3 no-underline">
                  <span className="col-span-1 font-mono text-sm text-sodium">{i + 1}</span>
                  <span className="col-span-4 text-base font-medium text-text group-hover:text-sodium">{s.title}</span>
                  <span className="col-span-7 text-sm text-dim">{s.line}</span>
                </a>
              </li>
            ))}
          </ol>
        </nav>
      </Wrap>
    </section>
  );
}

export default async function EvidencePage({ searchParams }: { searchParams: Promise<{ tx?: string }> }) {
  const [{ tx }, h, read] = await Promise.all([searchParams, headers(), readCensus()]);
  const origin = `${h.get("x-forwarded-proto") ?? "https"}://${h.get("host") ?? "localhost"}`;
  const money = rescueMoney(read.census);
  const tape = await rescueTape(money?.borrower ?? ARMED_BORROWER ?? "");
  return (
    <>
      <Head />
      <ThirdPartyBand />
      <CensusBand read={read} origin={origin} />
      <ProofBand money={money} tape={tape} />
      <TruthBand initialTx={tx && /^0x[0-9a-fA-F]{64}$/.test(tx) ? tx : ""} />
      <RecomputeBand />
      <LimitsBand />
      <section aria-label="Add QIE Mainnet" className="ground-drive border-t border-line">
        <Wrap className="py-20"><div className="mx-auto max-w-read"><AddChainCard /></div></Wrap>
      </section>
    </>
  );
}
