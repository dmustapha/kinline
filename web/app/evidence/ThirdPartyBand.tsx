// File: web/app/evidence/ThirdPartyBand.tsx
// #third-party: the rescue of a real QIELend loan that is not ours. The strongest fact on the page, so it sits first,
// with the explorer link and one read-only command that re-reads the loan's health either side of the rescue block.
import { Wrap } from "@/components/Shell";
import { AddressLink, TxLink } from "@/components/ui";
import { explorerTx } from "@/lib/chain";
import { KIN_VAULT } from "@/lib/config";

export const THIRD_PARTY_RESCUE = {
  tx: "0xeb8028a0951c7ed55035c0d4198bef3662f95c7b9b956b332e4cd45a3cc9f2d5",
  block: 12291186,
  borrower: "0x8cda928514d6f03a2f3b6d0c592bd45c92218300",
  hfBefore: "1.125",
  hfAfter: "1.50",
  repaid: "0.014924",
  tip: "0.000746",
} as const;

function recomputeCommand(vault: string): string {
  const r = THIRD_PARTY_RESCUE;
  return `for b in ${r.block - 1} ${r.block}; do cast call ${vault} "health(address)(uint256,uint256)" ${r.borrower} --block $b --rpc-url https://rpc5mainnet.qie.digital; done`;
}

function Fact({ label, value }: { label: string; value: string }) {
  return (
    <div className="border-b border-line py-3 last:border-b-0">
      <div className="flex items-baseline gap-4">
        <span className="text-base text-text">{label}</span>
        <span aria-hidden="true" className="leader" />
        <span className="font-mono text-lg tabular-nums text-sodium">{value}</span>
      </div>
    </div>
  );
}

export function ThirdPartyBand() {
  const r = THIRD_PARTY_RESCUE;
  return (
    <section id="third-party" aria-labelledby="third-party-h" className="ground-deck scroll-mt-6 border-t border-line">
      <Wrap className="grid gap-12 py-24 lg:grid-cols-12 lg:gap-16 lg:py-28">
        <div className="lg:col-span-5">
          <h2 id="third-party-h" className="max-w-md text-3xl font-semibold tracking-tight text-text">A loan that is not ours, lifted off the line.</h2>
          <p className="mt-5 max-w-prose text-base text-dim">
            At block {r.block.toLocaleString("en-US")} the vault repaid part of a real QIELend loan held by <AddressLink address={r.borrower} />, an address that is not on our TEAM list. Its guarded health went from {r.hfBefore} to {r.hfAfter}.
          </p>
          <p className="mt-3 max-w-prose text-sm text-faint">The backer and the wallet that pressed are ours. The borrower never asked and did nothing, so it is counted as outside but not as a user.</p>
          <p className="mt-6 text-base">
            <a href={explorerTx(r.tx)} target="_blank" rel="noreferrer" className="inline-flex min-h-11 items-center">Open the rescue on the explorer</a>
          </p>
        </div>
        <div className="lg:col-span-7">
          <div className="plate px-7 py-6 sm:px-9">
            <Fact label="Health before" value={r.hfBefore} />
            <Fact label="Health after" value={r.hfAfter} />
            <Fact label="Repaid into the loan" value={`${r.repaid} QUSDC`} />
            <Fact label="Tip to the presser" value={`${r.tip} QUSDC`} />
            <div className="flex flex-wrap items-center gap-x-3 pt-3 text-sm text-dim">The transaction <TxLink hash={r.tx} /></div>
          </div>
          <div className="well mt-6 px-5 py-4 text-sm text-dim">
            <p>Re-read the health at the block before and the rescue block (prints 1.125e18, then 1.5e18):</p>
            <code className="mt-2 block break-all text-xs text-text">{recomputeCommand(KIN_VAULT ?? "0xedf560be4cd840f4cf1b31f980567e9ee9d67873")}</code>
          </div>
        </div>
      </Wrap>
    </section>
  );
}
