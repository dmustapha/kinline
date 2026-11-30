# Kinline for judges

**One line:** a relative's pledge that can repay one person's QIELend loan, and nothing else; anyone can press Rescue when the loan nears liquidation.

**One proof command** (no key, no wallet, reads QIE mainnet only):

```bash
git clone https://github.com/dmustapha/kinline && cd kinline && pnpm install && pnpm verify-claims
```

It re-derives the headline numbers from chain logs: 16 borrowers ever on QIELend, 53 repays, 5 third-party repays (all ours: our probe and the vault's 4 rescues), 0 liquidations, at block 12,292,043.

**Live app:** https://kinline-eta.vercel.app (start with "See loans near the line", then `/proof` and `/census`).

**Contract:** KinVault `0xedf560be4cd840f4cf1b31f980567e9ee9d67873` on QIE mainnet (chain 1990), [explorer](https://mainnet.qie.digital/address/0xedf560be4cd840f4cf1b31f980567e9ee9d67873). The rescue of a real third-party QIELend loan: [0xeb8028a0...f2d5](https://mainnet.qie.digital/tx/0xeb8028a0951c7ed55035c0d4198bef3662f95c7b9b956b332e4cd45a3cc9f2d5); the cold-wallet press on the live site: [0x74b6df65...be9](https://mainnet.qie.digital/tx/0x74b6df651a01fdd100a133f2bed94a32e1b4625c42d3cd7bd4ac2cc8a209cbe9); the first, all-TEAM rescue: [0xb78138a7...e86a](https://mainnet.qie.digital/tx/0xb78138a7ac3e76f5aab992fd51ef1b9bed77a57b4aa1f9c0b6e0e3054563e86a).

**Honesty first:** every backer and presser is a labelled TEAM wallet. The one non-TEAM address on chain is the QIELend borrower our pledge rescued, who took no action; the census lists it as external, but it is not a user. There are no outside users yet, and no liquidation has ever fired on QIELend.

Next:
- [JUDGE_GUIDE.md](JUDGE_GUIDE.md): the first 60 seconds, click by click.
- [../JUDGE.md](../JUDGE.md): ten claims, one command each, with the block they were last read at.
- [FEEDBACK.md](FEEDBACK.md): questions reviewers raised, our answer, and what changed.
