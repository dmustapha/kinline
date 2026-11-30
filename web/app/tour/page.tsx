// File: web/app/tour/page.tsx
// /tour (was /demo): two minutes, five checks, nothing needs a wallet. Each step is one sentence, one real object, one link
// out and one command to re-check it. Below the steps, the presenter's run (Presenter.tsx: READY / NOT READY from the
// dry run, logic as DemoGuided). Every figure here is read from the committed proof records or the chain.
import { Wrap } from "@/components/Shell";
import { LinkButton } from "@/components/ui";
import { DEPLOY_BLOCK, FAILED_BORROWS, KIN_VAULT } from "@/lib/config";
import { explorerAddress, explorerTx } from "@/lib/chain";
import { committedRescueMoney } from "@/app/evidence/data";
import { Presenter } from "./Presenter";

export const metadata = { title: "Two-minute tour - Kinline" };

interface Check { id: string; title: string; time: string; sentence: string; proof: { href: string; label: string; external?: boolean }; command: string }

const short = (h: string) => `${h.slice(0, 6)}...${h.slice(-4)}`;

function checks(): Check[] {
  const rescue = committedRescueMoney();
  const vault = KIN_VAULT ?? "";
  return [
    {
      id: "vault", title: "The vault on mainnet", time: "0:00",
      sentence: `KinVault is deployed on QIE mainnet${DEPLOY_BLOCK ? ` at block ${DEPLOY_BLOCK.toLocaleString("en-US")}` : ""}. There is no admin key and no function that sends a pledge anywhere but the borrower's own loan.`,
      proof: { href: vault ? explorerAddress(vault) : "/evidence#limits", label: vault ? `Open ${short(vault)} on the explorer` : "Read the limits", external: Boolean(vault) },
      command: vault ? `cast code ${vault} --rpc-url https://rpc5mainnet.qie.digital` : "pnpm verify-claims",
    },
    {
      id: "rescue", title: "The real rescue", time: "0:25",
      sentence: rescue
        ? `One rescue has happened, on our own TEAM loan: the vault repaid ${rescue.repaid} dollars of it at block ${rescue.block.toLocaleString("en-US")}, the caller earned a ${rescue.tip} tip, and ${rescue.home} went home to the backer.`
        : "The one recorded rescue, on our own TEAM loan, with every transaction.",
      proof: { href: "/evidence#proof", label: "See where the pledge went" },
      command: rescue ? `cast receipt ${rescue.tx} --rpc-url https://rpc5mainnet.qie.digital` : "pnpm verify-claims",
    },
    {
      id: "refusals", title: "The refusals", time: "0:50",
      sentence: "Pressed again six blocks later, the vault refused: Cooldown. Pressed again an hour later, it refused because the loan was healthy. A refused press spends nothing.",
      proof: { href: rescue ? `/loan/${rescue.borrower}` : "/loans", label: "Open that loan's page and its Tape" },
      command: "pnpm verify-claims",
    },
    {
      id: "count", title: "The count", time: "1:15",
      sentence: "Every address that has used Kinline is counted from chain logs, our own TEAM wallets first and named. Demand today is zero, and the count says EXTERNAL_COUNT 0.",
      proof: { href: "/evidence#census", label: "Open the census" },
      command: "pnpm census",
    },
    {
      id: "disagree", title: "What disagrees", time: "1:40",
      sentence: "A QIELend borrow mined with receipt status 1, so the wallet tool says success, while QIELend itself logged a failure and lent nothing. Kinline reads QIELend, never the wallet tool.",
      proof: { href: `/evidence?tx=${FAILED_BORROWS[0]}#status-truth`, label: "See both readings side by side" },
      command: `cast receipt ${FAILED_BORROWS[0]} --rpc-url https://rpc5mainnet.qie.digital`,
    },
  ];
}

function Step({ check, n, next }: { check: Check; n: number; next: Check | null }) {
  return (
    <li id={check.id} className="scroll-mt-6 grid gap-x-12 gap-y-5 border-t border-line py-12 lg:grid-cols-12">
      <div className="lg:col-span-4">
        <p className="flex items-baseline gap-3 text-sm text-faint">
          <span className="inline-flex size-11 items-center justify-center rounded-full border-2 border-sodium font-mono text-base text-sodium">{n}</span>
          <span>step {n} of 5 . {check.time}</span>
        </p>
        <h2 className="mt-4 text-3xl font-semibold tracking-tight text-text">{check.title}</h2>
      </div>
      <div className="lg:col-span-8">
        <p className="max-w-prose text-xl leading-snug text-text">{check.sentence}</p>
        <div className="well mt-6 px-5 py-4">
          <p className="text-xs text-faint">Check it yourself</p>
          <code className="mt-1.5 block break-all text-sm text-dim">{check.command}</code>
        </div>
        <div className="mt-6 flex flex-wrap items-center gap-x-6 gap-y-3">
          {check.proof.external
            ? <a href={check.proof.href} target="_blank" rel="noreferrer" className="btn btn-primary">{check.proof.label}</a>
            : <LinkButton href={check.proof.href}>{check.proof.label}</LinkButton>}
          {next ? <a href={`#${next.id}`} className="inline-flex min-h-11 items-center text-sm">Next step: {next.title}</a> : <a href="#presenter" className="inline-flex min-h-11 items-center text-sm">Next: the presenter&apos;s run</a>}
        </div>
      </div>
    </li>
  );
}

export default function TourPage() {
  const list = checks();
  const rescue = committedRescueMoney();
  return (
    <>
      <section className="ground-hero">
        <div aria-hidden="true" className="grain" />
        <Wrap className="relative grid gap-12 py-20 lg:grid-cols-12 lg:gap-16 lg:py-24">
          <div className="lg:col-span-7">
            <h1 className="max-w-2xl text-display text-text">Two minutes, five checks. Nothing needs a wallet.</h1>
            <p className="mt-6 max-w-prose text-lg text-dim">Each step is one sentence, the real thing on the chain, and one command that reads it again. Our own wallets are labelled TEAM everywhere. Demand today is zero.</p>
          </div>
          <nav aria-label="The five checks" className="self-end lg:col-span-5">
            <ol className="border-t border-line-strong">
              {list.map((c, i) => (
                <li key={c.id} className="border-b border-line">
                  <a href={`#${c.id}`} className="group grid min-h-11 grid-cols-12 items-baseline gap-x-3 py-3 no-underline">
                    <span className="col-span-1 font-mono text-sm text-sodium">{i + 1}</span>
                    <span className="col-span-8 text-base font-medium text-text group-hover:text-sodium">{c.title}</span>
                    <span className="col-span-3 text-right font-mono text-sm text-faint">{c.time}</span>
                  </a>
                </li>
              ))}
            </ol>
          </nav>
        </Wrap>
      </section>
      <section className="ground-drive" aria-label="The five checks">
        <Wrap className="py-8">
          <ol>{list.map((c, i) => <Step key={c.id} check={c} n={i + 1} next={list[i + 1] ?? null} />)}</ol>
        </Wrap>
      </section>
      <section id="presenter" aria-labelledby="presenter-h" className="ground-deck scroll-mt-6 border-t border-line">
        <Wrap className="py-20">
          <h2 id="presenter-h" className="text-3xl font-semibold tracking-tight text-text">The presenter&apos;s run</h2>
          <p className="mt-3 max-w-prose text-base text-dim">For the live demo only. The lamp reads the staged TEAM position from the chain now; it lights only when the position is under the line and the dry run of the exact press passes.</p>
          <div className="mt-10"><Presenter recordedTx={rescue?.tx ?? process.env.NEXT_PUBLIC_RECORDED_RESCUE_TX ?? ""} /></div>
        </Wrap>
      </section>
    </>
  );
}
