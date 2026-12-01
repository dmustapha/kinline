# Security

## Scope and status

Kinline is a hackathon build for QIE Hackathon 3.0. It is fork-tested against QIE mainnet (chain 1990), NOT audited and not insured. The headline contract, `KinVault`, is one contract with no owner, no admin, no upgrade path, no pause and no post-constructor setter; every parameter is an immutable. Nothing in this repository is described as deployed or verified until the explorer shows it. Every figure quoted anywhere is recomputable (see `CLAIMS.md`).

## Threat matrix

Each row names the enforcement, the file and the test or command that proves it. Rows 1 to 22 cover the contract, keeper and drip core; rows 23 to 33 cover the web app and the drip route. Rows 3 and 7 depend on plan deltas PD-10 and PD-9, which stay UNVERIFIED until Phase 1 Task 1.3 passes tests T_F8 and T_F7.

| # | Threat | Enforcement | File | Proof |
|---|---|---|---|---|
| 1 | attacker redirects pledged funds | no function takes a destination; funds go only to the stored backer, the router, `repayBorrowBehalf` for one borrower, or the bounded tip | `contracts/src/KinVault.sol` | T_A2, T7 |
| 2 | second backer takes over a slot | `WrongBacker` | KinVault `_addPledge` | T7 |
| 3 | dust pledge squats a borrower's slot | `minPledge` and borrower `declinePending`; because `activate` is permissionless a stranger can also ACTIVATE a squat, which is cleared only by plan delta PD-10 (`declinePending` works on an activated pledge; UNVERIFIED until Task 1.3 passes T_F8) | KinVault | T_D1a, T_D1b, T_D2a, T_D2b, T_F8 |
| 4 | pledged money locked forever | 7 day pending and 30 day active expiry, `refund` by anyone to the backer only | KinVault `refund` | T_D4a, T_D4b |
| 5 | QIELend failure read as success (code 12, 13, 9) | `RepayFailed(code)` and the balance-delta check, whole call reverts including the tip | KinVault `rescue` | T3, T3b, T3c |
| 6 | pledge for a borrow that failed (code 3, receipt status 1) | `activate` reads `borrowBalanceStored`, `NoDebt` | KinVault `activate` | T1 |
| 7 | pool dumped before a QIE pledge | `minOut` from the lower of feed and pool covers the pledge's own price impact and a stale feed; a pool pre-dumped under a FRESH feed sets the low price itself and is closed only by plan delta PD-9 (`PoolDisagrees` when feed and pool differ beyond `bandBps`; UNVERIFIED until Task 1.3 passes T_F7) | KinVault `pledgeQIE`, `PriceGuard.sol` | T4b (price impact), T_F7 |
| 8 | stale feed trusted | `FeedStaleUncorroborated` beyond 24 h when the pool disagrees beyond `bandBps` | `PriceGuard.sol` | T4c, T_D6 |
| 9 | zero, negative, future or empty price inputs | `BadFeed`, `BadPool` | `PriceGuard.sol` | T_A5 |
| 10 | reentrancy through the market or the router | `nonReentrant` on every state-changing external path that makes an external call | KinVault | T_A1a, T_A1b |
| 11 | tip farming by repeated rescues | cooldown 3600 s, health gate, tip equals `tipBps` of repaid, repaid plus tip at most the pledge | KinVault `_plan`, `rescue` | T_A3, T7, T7b |
| 12 | over-repay after another party reduced the debt | plan bounded by debt, `NoDebt`, `ZeroAmount` | KinVault | T_A4a, T_A4b |
| 13 | open allowance left on the market | approve exactly `repaid`, consumed by the repay | KinVault | T_A6 |
| 14 | owner or admin rug | none exists; every parameter is an immutable | KinVault | T_A2 (no setter in the method list) |
| 15 | mis-typed deploy parameter | constructor `BadParams`, `TipTooHigh`, pair-token check; deploy script logs the live feed-pool gap | KinVault constructor, `Deploy.s.sol` | T_X2, T7 |
| 16 | keeper key stolen | holds gas dust only; every function it presses is permissionless, so the key has no special on-chain power | `scripts/keeper/keeper.ts` | design |
| 17 | keeper presses something else | `ALLOWED_ACTIONS` allowlist enforced in `execute` | `decide.ts`, `keeper.ts` | decide.test.ts |
| 18 | two keepers or a retry storm | single-instance lock with stale-pid recovery, per-action backoff, every pass re-reads chain state | `keeper.ts` | startup run, decide.test.ts |
| 19 | key printed in logs or errors | the key is never logged; every log line is redacted of the key string; missing key error shows no value | `keeper.ts`, `deploy-mainnet.sh` | startup run with a missing key |
| 20 | gas-dust abuse | per-address 0.03 QIE, total 0.30 QIE, contract and TEAM addresses refused | `scripts/dust/drip-core.ts` | drip-core.test.ts |
| 21 | deploy before Dami confirms the spend | `--broadcast` and `KIN_SPEND_CONFIRMED=yes` both required, balance floor 0.02 QIE | `scripts/deploy-mainnet.sh` | refusal run |
| 22 | lookalike token or wrong contract | hard-coded `OFFICIAL` map and constructor addresses, pair tokens checked, no symbol lookup | `adapters/qie/chain.ts`, `Deploy.s.sol` | T_X2 |
| 23 | dust wallet drained by many addresses or many IPs | per-address 0.03, total 0.30 QIE, and the wallet itself holds only about 0.35 QIE, so the worst case is bounded by the balance | `web/lib/dust-handler.ts`, `scripts/dust/drip-core.ts` | `web/test/dust.test.ts` |
| 24 | two simultaneous requests both pass the cap and both send | one drip at a time per instance, and the ledger is rebuilt from chain before each decision; across instances the wallet balance is the backstop | `web/lib/dust-handler.ts` (`serial`), `web/lib/dust-ledger.ts` | `dust.test.ts` "serialises two simultaneous requests" |
| 25 | dust key leaks through logs, responses or errors | the key is read only inside `buildDeps`, is never logged or returned, is format-checked, and the response bodies are fixed strings | `web/app/api/dust/route.ts` | no-key refusal in the Playwright smoke; `rg` finds no key variable in a response path |
| 26 | cold start resets the per-address cap | the ledger lives on chain (the dust wallet's own outgoing transfers), not in memory or a database | `web/lib/dust-ledger.ts` | `dust.test.ts` on-chain ledger test |
| 27 | hostile calldata from the QIELend builder API | every builder step must target one of five official contracts, else the page builds the steps locally from ABIs; the wallet shows the transaction | `web/lib/engine/steps.ts` (`onlyOfficialTargets`) | `web/test/cap.test.ts` |
| 28 | lookalike token or contract in the UI | hard-coded `OFFICIAL` map, no symbol lookup, addresses linked to the explorer | `adapters/qie/chain.ts`, `web/lib/chain.ts` | Section 6 row 22 |
| 29 | the wallet tool's status is mistaken for truth | the vault never calls it; the panel prints both answers and `MCP_PRESENTATION_ONLY`; INVARIANT 7 delete-smoke | `web/features/status-truth/*` | `scripts/delete-status-truth-smoke.sh`, `live.test.ts` |
| 30 | a stale or partial census is read as live | every census carries its block and a `stale` flag; the page prints "last good snapshot at block N" | `web/lib/census.ts`, `web/components/CensusStrip.tsx` | `census-core.test.ts`, live test |
| 31 | market borrowers counted as Kinline users | census tiers apply only to addresses in KinVault events; market counts are labelled as the market | `web/lib/census-core.ts` | `census-core.test.ts` "never counts market borrowers" |
| 32 | framing or MIME sniffing of the app | `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, strict referrer policy; React escapes all text | `web/next.config.ts` | build loads the config |
| 33 | a press that would revert burns gas or confuses the user | the dry run runs first and the button stays grey unless it passes; the reason is shown in words | `web/components/useTx.ts`, `useRescueState.ts` | Section 15 manual checklist (needs a deployed vault) |

## How to verify

```bash
# the contract's whole public surface (no function takes a destination for pledged funds)
cd contracts && forge inspect KinVault methodIdentifiers

# the full fork suite against live QIE mainnet state (read only, no key needed)
pnpm test:contracts

# the named invariant tests
cd contracts && forge test --fork-url https://rpc5mainnet.qie.digital --fork-block-number 12271465 --match-test 'test_T7|test_T_A2|test_T_A3'

# every headline number, recomputed from chain state into evidence/claims.json
pnpm verify-claims

# TEAM wallets are never counted as users
pnpm census --assert-team-disjoint

# the TypeScript and web suites
pnpm typecheck && pnpm test:ts && pnpm test:web
```

The Wallet MCP panel is presentation only: `pnpm delete-smoke` removes it and rebuilds.

## Not defended against

- A price move or manipulation inside `slippageBps` (2%) and `bandBps` (5%) (and, until plan delta PD-9 is built, a pool dumped before a QIE pledge under a fresh feed, which fills at the dumped price: loss is bounded by the standing-record cap, 0.50 QUSDC for a fresh address, but is real): the guard reads spot, not a TWAP, so a determined actor with capital can force an early rescue or a slightly worse swap; the loss is bounded by the minimum-repay rule, the cooldown and the cap, not removed.
- The feed and the pool both being wrong together, or QIELend's own oracle (which ignores `updatedAt`) liquidating a position before a rescue lands. A rescue cannot prevent a liquidation and the product never claims it does.
- QIELend or QUSDC administrators pausing markets, changing parameters, upgrading or blacklisting: a paused QUSDC makes rescue revert `RepayFailed` or `TransferFailed` and can strand a refund until it resumes.
- A pledge is a gift once a rescue fires: the money repays the borrower's debt and is not recoverable from the borrower.
- Slot re-squatting at the minimum pledge after each `declinePending` (and, with plan delta PD-10, after each decline of an activated squat): the squatter's money returns each time, so only gas is spent; there is deliberately no allowlist or admin. Without PD-10 an activated squat locks the slot for ACTIVE_TTL (30 days) and the keeper's auto-activate makes that likely. A fully spent pledge can leave 1 raw unit active (the `_plan` floor division only reaches `spent == amount` for hand-picked amounts); further rescues revert `ZeroAmount` until refund or release, and the 30-day expiry returns it. Deviation 8's 'no zombie state' holds only for those amounts. The dust drip ledger and the census read the explorer: a rate-limit reply parsed as an empty ledger resets the per-instance caps, and a 429 on the funder lookup can misfile a TEAM-funded address as external. Both are bounded (0.35 QIE wallet; census rechecked by `--assert-team-disjoint`) and are recorded as build-time hardening items in INVARIANTS.
- The standing record is not a credit score and is not sybil-proof: one actor can cycle borrow, pledge, repay and release to raise their own cap at the cost of gas.
- Collateral shapes other than qWQIE against QUSDC debt (`NoCollateral`), and debt in other markets (ignored).
- Keeper availability: the keeper is unarmed at submission (a read-only scheduled job with an unfunded key); anyone can press rescue, and that does not depend on the keeper.
- RPC lies, chain reorganisations, MEV ordering on QIE, and front-end phishing outside the `OFFICIAL` map.
- Audit and formal verification: none; the tests run against live state and a healed or liquidated demo borrower changes T0 and T2 (a healed borrower is re-armed in `setUp` by a logged price mock, which weakens T0 and T2 from real to mocked state).
- IP rotation against `/api/dust`: a determined actor can cycle addresses until the 0.30 QIE total is used; the loss is bounded by the dust wallet's balance (about 0.35 QIE, under 6 cents), and `DRIP_ENABLED=false` ends it at once.
- A visitor's own wallet, browser or extension being malicious, and phishing sites outside the deployed origin.
- The Wallet MCP, QIELend REST API or Blockscout being wrong or down: the first is presentation only, the second only suggests steps that must pass the official-target check, the third degrades to a labelled stale snapshot.
- Two Vercel instances racing on the drip ledger inside the explorer's indexing delay: both could send once to the same address; the wallet balance and the total cap bound the damage to cents.

## Reporting

No project contact handle exists yet. Until one does, report a vulnerability through the GitHub issue tracker of this repository (open an issue titled "security" and keep exploit details out of the public text; ask there for a private channel). The contact line will be replaced with a named handle once the owner registers one.
