# Architecture Decision Records

One ADR per load-bearing choice, transcribed from INVARIANTS.md RESOLVED DECISIONS and from the part B design. Every ADR names the rejected alternative and why.

Note for readers of the public repository: references to ARCHITECTURE and INVARIANTS sections point to the internal planning documents, which are not published. The public account of the same design is the README (How Kinline works, Core invariants), LIMITATIONS.md and SECURITY.md.

## ADR-001: One contract, no owner, no admin, no destination parameter
- Context: The product's whole claim is that pledged money can only repay one loan, return to its backer, pay a bounded tip, or swap a QIE pledge.
- Decision: KinVault is one deployed contract. Every parameter is an immutable set in the constructor; no setter, pause, upgrade path or function with an address-to-send-funds-to argument exists.
- Rejected: A governed vault with an owner who can pause, upgrade or sweep. Rejected because any admin power makes the headline claim unverifiable and a judge can attack it in one sentence.
- Consequence: A wrong tunable cannot be fixed after deploy, so the deploy script logs the live feed-to-pool gap and the constructor validates every argument. Buys a claim a reader can check in the method list.
- Where: contracts/src/KinVault.sol (ARCHITECTURE Section 3), INVARIANTS 1

## ADR-002: Pledge asset is QIE or QUSDC, QIE swapped through QIEDEX behind a floor
- Context: QIE holders are who actually exist on QIE; their relatives rarely hold dollars.
- Decision: pledgeQIE swaps through the QIEDEX router with minOut from the worse-of price; pledgeQUSDC takes dollars directly. Both end as a QUSDC balance in the vault.
- Rejected: QUSDC only (forces the relative to source dollars), and qQUSDC redeemed at rescue (adds a redeem step and a cash-availability risk).
- Consequence: The QIE path puts a thin pool in the execution path (about $9.4K across both sides), bounded by the guard, the 2 percent slippage floor and the cap. Buys a relative who holds only QIE.
- Where: KinVault.pledgeQIE, PriceGuard.sol, D-1

## ADR-003: Keeper tip is 5 percent with a constructor cap of 10 percent
- Context: Someone must have a reason to press Rescue; the amounts are cents.
- Decision: tipBps 500, constructor reverts TipTooHigh above 1000.
- Rejected: 0.5 percent (superseded by Dami's ruling) and zero (removes any incentive).
- Consequence: The tip is dust, so no outside keeper market is expected or claimed. At submission the keeper runs unarmed (read-only) on a scheduled job and presses nothing; it is armed by hand only after the demo is recorded.
- Where: KinVault constructor, D-2

## ADR-004: Ship the full five layers; the QUSDC-only vault plus census is a fallback, not the claim
- Context: Dami ruled the full scope; the build time is about 38 hours.
- Decision: All five layers are built. If KinVault is not deployed and one mainnet rescue proven by Nov 30 09:00 WAT, the QIE pledge path and the status-truth panel are hidden.
- Rejected: A staged cut as the plan (the earlier proposal).
- Consequence: A hard checkpoint decides, and the cut order is status-truth, then the QIE swap, then census polish. Never cut the code-0 check, TEAM labelling or the dry run.
- Where: PRD 7.4, D-3

## ADR-005: Demo at about 3 QIE and 2 QIE collateral
- Context: Dami's first cap reading was about $1 gross (about 6 QIE); the Phase 2.5 ruling then set the gross ceiling at 11.08 QIE (PLAN.md Appendix B plans 6.34, hard stop 7.50). The warroom's 10 QIE story costs about $1.70 and stays out because the demo is cents-scale by choice.
- Decision: The staged TEAM-A uses about 3 QIE, TEAM-B about 2 QIE; amounts are sized on the day from live prices.
- Rejected: Raising the cap to $3 to keep 10 QIE; counting only sunk spend.
- Consequence: The scale is real and small; no figure about the demo may claim a larger scale. Dami may override.
- Where: PRD section 6 seed table, D-4

## ADR-006: One backer per borrower
- Context: Many backers need a share and tip accounting model with no demo value.
- Decision: pledges is keyed by borrower with one backer slot.
- Rejected: Many backers per borrower.
- Consequence: A dust pledge could squat a slot, solved by ADR-007.
- Where: KinVault._addPledge, D-5

## ADR-007: Minimum pledge 0.05 QUSDC plus borrower-side declinePending
- Context: A one-backer slot invites squatting by a stranger.
- Decision: BelowMin under 50,000 raw units; the borrower can call declinePending on an unactivated slot.
- Rejected: Ignoring it (a 7-day block), or an allowlist (adds an admin).
- Consequence: The NotBorrower error is never declared: a stranger has no slot and gets NotPending, so the borrower copy hangs on the decline button.
- Where: KinVault, D-6, ARCHITECTURE Section 3 deviation 3 and 10

## ADR-008: Active pledges expire after 30 days
- Context: The spike locked an active pledge for as long as the loan lived.
- Decision: ACTIVE_TTL 30 days; refund works after expiry; activation restarts the clock.
- Rejected: No expiry, or letting a backer withdraw any time (pulls cover at the worst moment).
- Consequence: The backer must refund after 30 days if the loan lives on; a top-up restarts the 30-day clock.
- Where: KinVault.refund, D-7

## ADR-009: Rescue trigger 1.25, target 1.5, cooldown one hour
- Context: Leave room above QIELend's own 1.0 line; tested in the spike.
- Decision: triggerHf 1.25e18, targetHf 1.5e18, cooldown 3600.
- Rejected: 1.1 and 1.3 (too close to liquidation for a keeper to land).
- Consequence: A loan between 1.0 and 1.25 can be rescued by anyone; above 1.25 the vault refuses.
- Where: KinVault immutables, D-8

## ADR-010: Cents-scale pledge caps
- Context: The spike's 5 QUSDC scale exceeds the demo budget by orders of magnitude.
- Decision: baseCap and capStep 0.50 QUSDC, at most 10 steps from the standing record.
- Rejected: Spike scale.
- Consequence: The record is a guard rail, not a credit score, and is not sybil-proof.
- Where: KinVault.pledgeCap, D-9

## ADR-011: maxFeedAge is 24 hours
- Context: At 3 days the guard never fires on the 22 hour old feed.
- Decision: maxFeedAge 86400 s with a band of 500 bps (1000 if the live gap exceeds 300).
- Rejected: 3 days.
- Consequence: The guard refuses a stale feed the pool does not corroborate; QIELend itself ignores updatedAt.
- Where: PriceGuard.sol, D-10, D-17

## ADR-012: Health uses the worse of feed and pool
- Context: Feed-only trusts a stale price; pool-only trusts a thin pool.
- Decision: PriceGuard.read returns the lower price.
- Rejected: Feed only, or pool only.
- Consequence: The guard reads spot, not a TWAP, so it bounds loss and does not remove manipulation risk.
- Where: PriceGuard.sol, D-11
- Resolved at deploy (D-17): live feed-pool gap 72 bps on 2026-11-29 14:33 UTC (under 300), so BAND_BPS stays 500; PD-9 makes pledgeQIE revert PoolDisagrees outside that band.

## ADR-013: Wallet MCP only in the status-truth presentation panel
- Context: The invariant forbids any MCP on the core path.
- Decision: The only client lives in web/features/status-truth and web/app/api/status-truth; the page route is a thin re-export; a CI delete-smoke removes all three and rebuilds.
- Rejected: MCP balance preflight on the borrow page (the brief's idea), and embedding the receipt card inside the rescue page.
- Consequence: The panel may be removed without touching the loop; the rescue page links to it instead of embedding it so the delete-smoke build stays true.
- Where: web/features/status-truth, scripts/delete-status-truth-smoke.sh, INVARIANTS 7

## ADR-014: Census reads Blockscout logs with a stamped cache
- Context: The RPC caps eth_getLogs at 10,000 blocks.
- Decision: web/lib/census.ts pages Blockscout module=logs; a last-good snapshot is served stale with a block stamp when the explorer is down.
- Rejected: RPC getLogs windows, and a custom indexer.
- Consequence: Depends on Blockscout rate limits (unmeasured, U9); a stale snapshot is labelled, never hidden.
- Where: adapters/qie/blockscout.ts, D-13

## ADR-015: Build on a mainnet fork, deploy to mainnet
- Context: QIELend and QIEDEX parity on testnet 1983 is unchecked.
- Decision: fork tests against live state; no testnet step. The first build had 35; the suite is now 44 contract tests (42 fork tests plus an invariant run with a reachability check) and 5 debug witnesses, 47 of them in the standing gate `--no-match-contract KinVaultInvariantTest`.
- Rejected: Testnet first (PULSE's earlier plan).
- Consequence: Tests depend on live state, so a healed or liquidated demo borrower changes two tests.
- Where: contracts/test/KinVault.t.sol, D-14

## ADR-016: Ship on a Vercel URL first; no project X handle
- Context: Domain and handle are not registered and Dami ruled them later.
- Decision: The app deploys to a Vercel URL; the name Kinline is final.
- Rejected: Registering kinline.xyz and an X account before submission.
- Consequence: No social identity ships with the submission.
- Where: Section 17 deployment, D-15

## ADR-017: Keeper runs on a FREE always-on VM under systemd, with a GitHub Actions cron fallback
- Context: Dami ruled a free server; access is given at deploy time.
- Decision: deploy/keeper holds the unit, logrotate, install script and healthcheck; .github/workflows/keeper-once.yml is the fallback.
- Rejected: Dami's laptop (must stay awake through Dec 5) and a paid host.
- Consequence: A free VM can be reclaimed when idle and a scheduled job is best effort, so the healthcheck and the fallback both exist.
- Where: deploy/keeper, Section 17, supersedes D-16

## ADR-018: The demo is fully presenter-driven; a judge press is an optional bonus
- Context: Dami's rule: the demo must never depend on an outside person.
- Decision: /demo has a presenter guided run (staged TEAM position, one step per scene, a dry run before every press, an honest state banner, a recovery path) and a separate optional judge-try mode.
- Rejected: Making the judge's own phone the climax of the live demo.
- Consequence: The PRD scene 'The judge presses Rescue' and the WINNER-BRIEF demo obligation were reworded (ARCHITECTURE.md 20.2 rows 3, 8, 11, 12, 20; applied 2026-11-29).
- Where: web/components/DemoGuided.tsx

## ADR-019: Judge gas dust is a capped drip with an on-chain ledger
- Context: A judge wallet may hold no QIE; Dami approved a capped drip from a disclosed TEAM key.
- Decision: POST /api/dust sends 0.03 QIE once per address, 0.30 QIE total (Dami to nod); the ledger is rebuilt from the dust wallet's own transfers on Blockscout; the dust key holds only cents and lives as a server env var on Vercel.
- Rejected: A database or KV store on the web host (adds state and a store), an in-memory ledger (a cold start resets the cap), and a manual TEAM send per judge.
- Consequence: This is the one place a key lives on the host; it is disclosed, holds about 0.35 QIE, and the drip can be switched off with DRIP_ENABLED=false.
- Where: web/app/api/dust/route.ts, scripts/dust/drip-core.ts

## ADR-020: Census tiers apply to Kinline participants; market counts are shown as context
- Context: Counting the 5 other QIELend borrowers as Kinline users would claim users that do not exist.
- Decision: Tier A is TEAM, tier B is funded by TEAM within two hops, tier C is external; they are computed over addresses that appear in KinVault events. QIELend market counts are labelled as the market.
- Rejected: Treating every live-debt address as an external user.
- Consequence: EXTERNAL_COUNT is 0 until a real outside address uses the vault, and the page says so.
- Where: web/lib/census-core.ts, INVARIANTS 6

## ADR-021: Headline numbers come from evidence/claims.json, not from prose
- Context: The recompute shows 14 borrowers ever, 47 RepayBorrow events and 1 third-party repay (our own probe), not 13, 60 and 0.
- Decision: Every UI surface imports the committed snapshot and shows its recompute command; the old figures are corrected in the amendment table.
- Rejected: Keeping the 13 and 0 of 60 wording.
- Consequence: The claim of uniqueness is restated narrowly (first named-relative pledge with a one-function executor); the single third-party repay is disclosed as ours.
- Where: web/lib/claims.ts, ARCHITECTURE Section 20

## ADR-022: Next.js 15.1.3 App Router with Tailwind v4.1.4 and viem
- Context: Fast to build, mobile first, one language end to end with the keeper.
- Decision: App Router, server components for read pages, client components for wallet flows, viem for chain access.
- Rejected: A Vite single page app (no server routes for the census and drip) and ethers (second client library beside the keeper's viem). Tailwind 4.0.0 was rejected after its build failed with an oxide scanner mismatch.
- Consequence: Versions are pinned exactly; the web app imports ../shared and ../adapters through externalDir.
- Where: web/package.json, web/next.config.ts

## ADR-023: Errors are shown as plain sentences decoded from the contract's custom errors
- Context: Judges and relatives cannot read revert data.
- Decision: explainError maps every KinVault error, the router floor and wallet rejection to copy; technical detail sits behind a disclosure.
- Rejected: Showing revert strings or hex.
- Consequence: One more table to keep in sync with the contract's error list (a test enforces coverage).
- Where: web/lib/errors.ts

## ADR-024: Every signature is preceded by a dry run through eth_call
- Context: A QIELend failure returns a code instead of reverting, and the RPC accepts eth_call with real balances.
- Decision: useTx and useRescueState call the real function with eth_call first and keep the button off unless it passes.
- Rejected: A client-side simulation library, which would also trip the no-fake-state guard.
- Consequence: The dry run can be stale by the time of the press; the page shows when it was read.
- Where: web/components/useTx.ts

## ADR-025: The borrow flow verifies each step by chain state, not by receipt
- Context: A mined borrow can carry QIELend Failure code 3 (three real examples).
- Decision: BorrowFlow compares debt and supplied balance before and after each step and marks REJECTED when nothing changed.
- Rejected: Trusting status 1 or the wallet tool.
- Consequence: One extra read per step.
- Where: web/lib/engine/steps.ts, web/components/BorrowFlow.tsx

## ADR-026: The claims snapshot is bundled at build
- Context: The proof page must not depend on filesystem access at runtime on Vercel.
- Decision: evidence/claims.json is imported as JSON; a stamped block shows on every page that uses it.
- Rejected: Reading the file at runtime.
- Consequence: The snapshot ages until pnpm verify-claims is re-run and redeployed; the page shows its block.
- Where: web/lib/claims.ts
