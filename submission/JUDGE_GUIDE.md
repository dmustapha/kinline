# The first 60 seconds

1. **Open [the live app](https://kinline-eta.vercel.app).** The red TEAM banner under the menu is on every page: every backer and presser so far is ours. The headline says what a pledge can do, and the line under it quotes how old the price behind every QIELend loan was at the last recompute (over a day). The rescue pages read it live.
2. **Press "See loans near the line".** You land on `/app/rescue`: the loans that have had a pledge, each with a stamp read live from the vault ("No loan now", "No pledge now"). Our two TEAM positions are idle between demos, so no Rescue button is lit. The button only lights when a dry run of the exact call succeeds.
3. **Open `/proof`.** The vault address, the deploy transaction, the 29 transactions recorded through Nov 29 with explorer links (the Nov 30 rescues, including the third-party one, are in the README's On mainnet table), the refusal calls (Cooldown, then Healthy) and the TEAM wallet list. Each number has the command that recomputes it.
4. **Open `/census`.** It recomputes from chain logs on every load: Kinline participants by tier (TEAM, funded by us, external) next to the QIELend market as context. External holds one address: the QIELend borrower our pledge rescued on Nov 30, who took no action and is not a user.
5. **Open `/status-truth`.** A real QIELend borrow that was mined with status success but failed inside QIELend (a `Failure` event, error 3). The QIE Wallet MCP answers "success" for it; the panel shows the chain's own reading beside it.

What you should not expect: a lit Rescue button (no TEAM position is armed right now), a working gas drip (off on this deployment, `/api/dust` answers 503 DISABLED), or an armed keeper (it runs read-only and presses nothing).

To check the contract by hand: `cast call 0xedf560be4cd840f4cf1b31f980567e9ee9d67873 'previewRescue(address)(uint256,uint256,uint256,uint256,bool)' 0x85dc8944ED69055938B61a5b6478045Dffca47dF --rpc-url https://rpc5mainnet.qie.digital` prints the health, debt, repay, tip and whether a rescue is allowed now (`false` while the position is idle).
