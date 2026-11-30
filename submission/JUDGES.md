# Kinline for judges

**One line:** a relative's pledge that can repay one person's QIELend loan, and nothing else; anyone can press Rescue when the loan nears liquidation.

**One proof command** (no key, no wallet, reads QIE mainnet only):

```bash
git clone https://github.com/dmustapha/kinline && cd kinline && pnpm install && pnpm verify-claims
```

It re-derives the headline numbers from chain logs: 16 borrowers ever on QIELend, 50 repays, 2 third-party repays (both ours: our probe and the vault's rescue), 0 liquidations.

**Live app:** https://kinline-eta.vercel.app (start with "See loans near the line", then `/proof` and `/census`).

**Contract:** KinVault `0xedf560be4cd840f4cf1b31f980567e9ee9d67873` on QIE mainnet (chain 1990), [explorer](https://mainnet.qie.digital/address/0xedf560be4cd840f4cf1b31f980567e9ee9d67873). The real rescue: [0xb78138a7...e86a](https://mainnet.qie.digital/tx/0xb78138a7ac3e76f5aab992fd51ef1b9bed77a57b4aa1f9c0b6e0e3054563e86a).

**Honesty first:** every wallet that has used Kinline is a labelled TEAM wallet. There are no outside users yet, and no liquidation has ever fired on QIELend.

Next:
- [JUDGE_GUIDE.md](JUDGE_GUIDE.md): the first 60 seconds, click by click.
- [../JUDGE.md](../JUDGE.md): ten claims, one command each, with the block they were last read at.
- [FEEDBACK.md](FEEDBACK.md): questions reviewers raised, our answer, and what changed.
