# Limitations

## In scope (built for this submission)
- KinVault, one contract with five layers: price guard, pledge in QUSDC or QIE, activation against QIELend's own debt, narrow rescue executor, standing record as events. 35 mainnet-fork tests pass (Section 4).
- A web app on chain 1990: guided borrow with an advisory cap, pledge, rescue with a dry run before every press, public rescue pages, census with TEAM tiers and a one-curl recompute, proof page with recompute commands, status-truth panel, and a presenter guided demo.
- A keeper that presses activate, rescue and release only, with a free-VM unit and a free scheduled-job fallback.
- A capped gas drip (0.03 QIE per address, 0.30 QIE total) from a disclosed TEAM wallet.
- Recomputed headline numbers in `evidence/claims.json`: 16 borrowers ever, 50 RepayBorrow events, 2 third-party repays, 0 liquidations, as of block 12263517. Before our activity: 14 borrowers, 47 repay events, 1 third-party repay (our Phase 0 probe). The rise to 16 / 50 / 2 is our own TEAM-A and TEAM-B (borrowed, repaid) and the vault's rescue repay for TEAM-A, so it is not market growth and not users.

## Feature-gated (deliberately not built for this scope)
- Yield-bearing pledge (qQUSDC redeemed at rescue). Reason: adds a redeem step and a cash-availability risk; a documented stretch.
- More than one backer per borrower. Reason: needs a share and tip accounting model with no demo value.
- A keeper market or an outside operator. Reason: the 5 percent tip is dust on cents-scale pledges; the team runs the keeper through Dec 5 and no keeper market is claimed.
- QIE ID or `.qie` names. Reason: apps cannot register names and almost nothing resolves; no integration is claimed.
- A time-weighted price. Reason: time; the guard reads spot, so it bounds loss and does not remove manipulation risk.
- A database or user accounts. Reason: the app is stateless by design (every number is read from chain).
- Production claims (audited, insured, bank-grade). Reason: this is a hackathon build with fork tests; an external review would be `[HUMAN_REVIEW_REQUIRED]` documentation only.
- Demand. Reason: D0; no outside user is claimed and the census prints `EXTERNAL_COUNT 0` when it is 0.
- A liquidation claim. Reason: no liquidation has ever fired on QIELend; Kinline never says it saved or prevented one.
- The Wallet MCP on the core path. Reason: INVARIANT 7; it appears only in the disclosed status-truth presentation feature.
- Thin-pool trigger hazard: a push on a thin QIEDEX pool can force an early rescue that spends a bounded pledge (bounded by the tip cap, the minimum repay and the one-hour cooldown); pools that disagree with the feed are refused for QIE pledges (PD-9). A feed-health-only trigger is a post-hackathon option.
- Keys off the web host: one exception. The dust drip signer is a fresh disclosed key holding about 0.35 QIE, set as a server env var on Vercel. Reason: a capped drip needs a signer; it holds cents, the drip has an off switch, and no deployer, keeper or TEAM demo key is ever on the host.

## Diaspora framing and the protocol-as-backer proposal
- Diaspora framing is a description of the mechanism, not a user claim. A relative abroad could pledge instead of sending a remittance, so the borrower keeps their QIE; the pledge is a gift that can only repay one loan, part of it can be spent by a rescue, and the rest returns to the backer. The invite card on the borrow page (link, WhatsApp message, QR code) is how a borrower would ask. No outside backer has used it: demand is D0.
- Protocol-as-backer is a PROPOSAL only (see PROPOSALS.md). QIELend or a treasury funding pledges for new borrowers is not built, not agreed with anyone and not claimed. No protocol backer exists; every backer to date is a labelled TEAM wallet.
- The invite link is a link, not an on-chain relationship. Anyone who opens it can pledge for that borrower; the vault binds a backer to a borrower only when the pledge is made.
