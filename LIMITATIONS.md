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

## Peer-review findings that need a contract change (deployed and verified bytecode)
KinVault at 0xedf560be4cd840f4cf1b31f980567e9ee9d67873 is deployed and verified on mainnet, so none of these were changed. Each would need a v2 deployment, which is future work and a separate spend decision. Reason for every row: deployed and verified bytecode.
- Pool-push price asymmetry: `pledgeQIE` reverts on a feed-versus-pool disagreement but `rescue` only emits PriceDisagree and proceeds on the guarded price. A same-transaction pool push could pull health under the trigger. A v2 would use a time-weighted pool price or revert on disagreement (the revert costs liveness under a stale feed). Already bounded by the tip cap, the minimum repay and the cooldown; spot pricing is stated above.
- Standing record is gameable: a pledge, repay, release loop with a sock-puppet backer raises the cap. A v2 would count a release only after a minimum pledge age (7 days). Treat the record as a display, not as trust.
- Tip to a borrower-controlled caller: when the borrower or an address they control presses rescue, they collect the 5 percent. A v2 could skip the tip when the caller is the borrower, which is not sybil-proof and would not be claimed as protection.
- Pledge squatting: a stranger can occupy the one pledge slot for a borrower. A v2 would let the borrower name the backer on-chain.
- Rescue and preview share logic only by mirroring, not by one internal function. The page and keeper still dry-run the real call before every press.
- Explorer verification is a partial match (`is_fully_verified` false in evidence 1.7). A v2 deploy would be verified from the exact standard-json input.
- No ABI-surface invariant test was added to the contract tests (no admin, pause, upgrade or destination-taking function), since contract tests were not touched; the deployed ABI has none of these today.

## Peer-review findings applied off-chain (this pass)
- Release is shown only for an active pledge with no debt and is gated by a dry run; a pending pledge shows plain text; an expired pledge shows a dry-run-gated Refund (web/lib/vault.ts `endAction`, RescuePanel).
- The trigger, target, cooldown and tip numbers on the rescue page are read from the vault instead of hardcoded.
- Keeper: a failed watch-list refresh no longer drops the tick, an unreadable state file rescans from the deploy block, and a missing DEPLOY_BLOCK is refused unless KEEPER_WATCH_ONLY is set. Tests pin the three-action allowlist and the exact-string arming rule.
- Not done tonight: external-pair onboarding kit and census counter, a scheduled keeper workflow, a demo re-arm plan, a backer disclosure gate, a read-only near-the-line page. These are open items for Dami (outreach and any mainnet write are his call); the headline stays "mechanism proven on TEAM wallets, demand 0".
