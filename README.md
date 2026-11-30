# Kinline

**A relative's pledge that can repay one person's QIELend loan, and nothing else.**

> The pledge can repay one loan, and nothing else.

[![QIE mainnet](https://img.shields.io/badge/QIE-mainnet%20chain%201990-f3ae51)](https://mainnet.qie.digital/address/0xedf560be4cd840f4cf1b31f980567e9ee9d67873)
[![License: MIT](https://img.shields.io/badge/license-MIT-c0baaf)](LICENSE)
[![Solidity 0.8.24](https://img.shields.io/badge/solidity-0.8.24-90b3e7)](contracts/src/KinVault.sol)
[![Next.js 15](https://img.shields.io/badge/next.js-15-6dc799)](web/package.json)

**[Live app](https://kinline-eta.vercel.app)** · **[Proof page](https://kinline-eta.vercel.app/proof)** · **[Verify in 60 seconds](#verify-it-yourself-in-60-seconds)** · **[Two-minute judge path](JUDGE.md)** · **[Run it locally](#setup-and-verification)**

Built for QIE Hackathon 3.0 (Mainnet Edition). Everything below runs on QIE mainnet, chain 1990.

![Kinline landing page](docs/images/home.png)

## Read this first

Every wallet that has touched Kinline so far is ours. The deployer, the two demo borrowers, the two backers, the rescue caller, the gas-drip wallet and the keeper wallet are listed in [`team-wallets.json`](team-wallets.json) and labelled TEAM on every page. Kinline has no outside users yet, and the census lists no external address (`"external": []`) until a real outsider acts. No liquidation has ever fired on QIELend, and Kinline does not claim to have saved or prevented one. What the mainnet transactions prove is that the mechanism works against the real QIELend market, not that anyone outside the team has used it.

## The problem

QIELend is the lending market on QIE. You lock QIE and borrow QUSDC (the QIE dollar) against it. If the price of QIE drops, your health factor falls, and below 1.0 anyone can liquidate you. Three things make that worse on QIE today.

1. **The price behind every loan is stale.** The QIE/USD feed QIELend reads was about 40 hours old at our last snapshot (`feed-age` 145,629 seconds at block 12,273,044 in [`evidence/claims.json`](evidence/claims.json)). A borrower cannot trust the number that decides their liquidation.
2. **Help cannot be targeted.** A relative who wants to help today has to send money to the borrower, who can spend it on anything. Nothing lets them say "this money may only repay that loan".
3. **Nobody is watching.** A loan drifts toward the line overnight, and there is no one obliged to act.

## How Kinline works

A backer (a relative, a friend, anyone) locks a small pledge for one named borrower in a vault. The pledge sits idle until the borrower's loan gets close to liquidation. Then anyone, including a stranger on their phone, can press Rescue, and the vault repays part of that one loan directly into QIELend. The money can go to three places only: the borrower's QIELend debt, back to the backer, or a 5 percent tip to whoever pressed Rescue.

```
 backer ──pledge (QUSDC, or QIE swapped behind a price floor)──▶ KinVault ──┐
                                                                            │  health < 1.25 and pledge active
 anyone ──────────────────────────── rescue(borrower) ─────────────────────▶│
                                                                            ▼
                                           qQUSDC.repayBorrowBehalf(borrower, repaid)   (QIELend)
                                           tip (5%) ──▶ caller        rest stays pledged
 loan fully repaid ──release(borrower)──▶ remaining pledge back to the stored backer only
```

The five layers live in one contract, [`contracts/src/KinVault.sol`](contracts/src/KinVault.sol) (342 lines) plus [`PriceGuard.sol`](contracts/src/PriceGuard.sol) (44 lines):

| Layer | Job | Where |
|---|---|---|
| L1 Price guard | Read the QIE/USD feed and the QIEDEX pool. Use the lower of the two. Accept a stale feed only when the pool agrees within 5 percent, otherwise revert `FeedStaleUncorroborated`. | `PriceGuard.sol:41` |
| L2 Pledge | Take QUSDC, or take QIE and swap it on QIEDEX with a minimum output derived from L1. Capped per borrower by the standing record. | `KinVault.sol:141`, `KinVault.sol:148` |
| L3 Activation | A pledge activates only once QIELend itself reports debt for the borrower. | `KinVault.sol:184` |
| L4 Rescue executor | Anyone may call it. Its only value-moving external call is `repayBorrowBehalf` for the bound borrower, and it reverts unless QIELend returns code 0. | `KinVault.sol:279` |
| L5 Standing record | Every rescue and release is an event plus an on-chain record that raises the next pledge cap. A public census recomputes it from logs. | `KinVault.sol:75` |

The heart of the rescue, verbatim from the deployed source:

```solidity
function rescue(address borrower) external nonReentrant returns (uint256 repaid, uint256 tip) {
    Pledge storage p = pledges[borrower];
    if (!p.active) revert NotActive();
    if (block.timestamp < uint256(p.lastRescue) + cooldown) revert Cooldown();
    PriceGuard.Reading memory r = _price();
    uint256 debt = qQusdc.borrowBalanceStored(borrower);
    if (debt == 0) revert NoDebt();
    uint256 hf = _limit(borrower, r.price) * 1e18 / debt;
    if (hf >= triggerHf) revert Healthy(hf);
    // ...
    uint256 code = qQusdc.repayBorrowBehalf(borrower, repaid);
    if (code != 0) revert RepayFailed(code);
```

## Verify it yourself in 60 seconds

Nothing below needs a key or a wallet. Every command only reads QIE mainnet or the live app.

```bash
# 1. The live app is up and reads the chain.
curl -s https://kinline-eta.vercel.app/api/health | jq '{ok, vault, block: .rpc.block}'
# -> {"ok": true, "vault": "0xedf560be4cd840f4cf1b31f980567e9ee9d67873", "block": "<current block>"}

# 2. The vault is on mainnet, with the 5 percent tip it was deployed with.
cast call 0xedf560be4cd840f4cf1b31f980567e9ee9d67873 'tipBps()(uint256)' --rpc-url https://rpc5mainnet.qie.digital
# -> 500

# 3. A real rescue went through, called by a wallet that is neither the borrower nor the backer (both TEAM).
curl -s https://mainnet.qie.digital/api/v2/transactions/0xb78138a7ac3e76f5aab992fd51ef1b9bed77a57b4aa1f9c0b6e0e3054563e86a | jq -r '[.status,.method,.from.hash]|join(" ")'
# -> ok rescue 0x6e0956A15994e964B558505820E433F3bda89363

# 4. The census recomputes live and counts TEAM wallets as TEAM.
curl -s https://kinline-eta.vercel.app/api/census.json | jq '{headline, external}'
# -> {"headline": "4 addresses have used Kinline so far: 4 are our own team wallets, 0 were funded by us, and 0 are external. ...", "external": []}

# 5. Re-derive every headline number from chain logs (16 borrowers ever, 50 repays, 2 third-party, 0 liquidations).
git clone https://github.com/dmustapha/kinline && cd kinline && pnpm install && pnpm verify-claims
```

[`JUDGE.md`](JUDGE.md) has ten more rows, each with one command, the expected output and the block it was last read at.

## On mainnet

| What | Address or transaction | Explorer |
|---|---|---|
| KinVault | `0xedf560be4cd840f4cf1b31f980567e9ee9d67873` (block 12,261,151) | [address](https://mainnet.qie.digital/address/0xedf560be4cd840f4cf1b31f980567e9ee9d67873) |
| Deploy | `0xc1b73418e090c5c3b64d3d38af1fcaf0ecf2504c6e42470840aa5e808ad269b4` | [tx](https://mainnet.qie.digital/tx/0xc1b73418e090c5c3b64d3d38af1fcaf0ecf2504c6e42470840aa5e808ad269b4) |
| Rescue (TEAM caller, TEAM loan, repaid 0.04564 QUSDC, tip 0.002282) | `0xb78138a7ac3e76f5aab992fd51ef1b9bed77a57b4aa1f9c0b6e0e3054563e86a` | [tx](https://mainnet.qie.digital/tx/0xb78138a7ac3e76f5aab992fd51ef1b9bed77a57b4aa1f9c0b6e0e3054563e86a) |
| Borrower repaid in full after the rescue | `0xdcb5160db3d8c1e5b5388c8028cd781030e7208ea5d9f182416020218d04a85a` | [tx](https://mainnet.qie.digital/tx/0xdcb5160db3d8c1e5b5388c8028cd781030e7208ea5d9f182416020218d04a85a) |
| Unused pledge released to the backer | `0x250c4af53af8e4d9c75f06630f0bf01a3359f2843f62e83cfedd77e3ef697ad4` | [tx](https://mainnet.qie.digital/tx/0x250c4af53af8e4d9c75f06630f0bf01a3359f2843f62e83cfedd77e3ef697ad4) |
| First third-party `repayBorrowBehalf` on QIELend (our probe, before the vault existed) | `0x80a5c88728850eca7c029d09e414d8b8e49251bbaa4e205590b5b3a1db3cdd49` | [tx](https://mainnet.qie.digital/tx/0x80a5c88728850eca7c029d09e414d8b8e49251bbaa4e205590b5b3a1db3cdd49) |
| Second press refused | no transaction: a read-only call 6 blocks after the rescue reverts `Cooldown()` (`0xb0782df7`), recorded in [`evidence/proof-txs.json`](evidence/proof-txs.json) | |

All 29 recorded transactions, in order, are on the [proof page](https://kinline-eta.vercel.app/proof) and in [`submission/proof.md`](submission/proof.md).

Source verification: the explorer lists KinVault as verified with a partial match (`is_verified` true, `is_fully_verified` false). Two re-submissions did not change the badge, and Sourcify has no chain 1990. To check the source is the deployed code yourself, `bash scripts/wire/bytecode-match.sh` compiles the committed standard-json input with solc 0.8.24 and prints `MATCH-OUTSIDE-IMMUTABLES`.

## How QIE is used

| Mechanic | QIE component and exact call |
|---|---|
| The only way pledged money leaves the vault toward a loan | QIELend qQUSDC `repayBorrowBehalf(borrower, repaid)`, reverting unless it returns 0 (`KinVault.sol:306`) |
| A pledge activates only against real debt | QIELend qQUSDC `borrowBalanceStored(borrower)` (`KinVault.sol:184`) |
| Health is computed from the borrower's real collateral | QIELend qWQIE `balanceOf`, `exchangeRateStored`, comptroller `markets(qWQIE)` collateral factor 0.5 |
| The price behind the trigger | QIE Oracle QIE/USD `latestRoundData()` at `0x3Bc617cF3A4Bb77003e4c556B87b13D556903D17`, cross-checked against the QIEDEX WQIE/QUSDC pool `getReserves()` |
| A backer can pledge plain QIE | QIEDEX router `swapExactETHForTokens` with a minimum output from the price guard |
| The guided borrow page | QIELend's own builder API, accepted only when its steps match our locally built calls byte for byte, else our own viem steps |
| Status-truth panel (presentation only) | QIE Wallet MCP `qie_get_tx_status`: it answers `success` for a mined borrow that QIELend failed (a `Failure` event with error 3), and the panel shows the chain's own reading beside it |

## Core invariants

- **Funds have three exits.** No owner, admin, pause, upgrade, withdraw or sweep function exists. The 34-method ABI is pinned by `test_T_A2_interface_has_no_function_that_takes_a_destination`.
- **Rescue only under the line.** A healthy loan reverts `Healthy(hf)`. An inactive pledge reverts `NotActive()`. A loan with no debt reverts `NoDebt()`.
- **One press an hour per pledge.** A second press inside the hour reverts `Cooldown()`.
- **QIELend must agree.** Any non-zero `repayBorrowBehalf` code reverts `RepayFailed(code)`, so a quietly failed repay can never look like a rescue.
- **A stale price needs a witness.** A feed older than 24 hours is used only when the pool agrees within the band, else `FeedStaleUncorroborated`. A QIE pledge reverts `PoolDisagrees()` when the two disagree.
- **Caps come from history.** A pledge above the borrower's cap reverts `OverCap(cap)`. The cap is 0.50 QUSDC plus 0.50 per past rescue or release, up to ten.

## Security architecture

| Layer | Mechanism | Enforcement point |
|---|---|---|
| Contract | Reentrancy lock on every state-changing function | `nonReentrant` in `KinVault.sol` |
| Contract | Balance-delta accounting, so a direct token transfer cannot inflate a pledge | `KinVault.sol` `pledgeQUSDC`, `rescue` |
| Contract | Price floor on QIE swaps (feed times 0.95 times 0.98 in the worst case) | `PriceGuard.sol`, `KinVault.sol:148` |
| App | Dry run (`eth_call`) of the exact call before any button lights | `web/lib/vault.ts`, `web/components/RescuePanel.tsx` |
| App | Borrow steps from QIELend's builder accepted only byte for byte | `web/lib/engine/steps.ts` |
| API | Gas drip capped at 0.03 QIE per address and 0.30 QIE in total, enforced by the drip wallet's own nonce | `web/lib/dust-handler.ts`, `scripts/dust/drip-core.ts` |
| API | Per-caller rate limits keyed on the platform-set client address | `web/lib/rate-limit.ts` |
| Keeper | Read-only unless `KEEPER_ARMED=1`; may only call `activate`, `rescue`, `release` | `scripts/keeper/keeper.ts`, `scripts/keeper/decide.ts` |

The full threat matrix, including what is not defended against, is in [`SECURITY.md`](SECURITY.md).

## On-chain events

| Event | Indexed | Data | When |
|---|---|---|---|
| `Pledged` | borrower, backer | amount, qieIn | a QUSDC or QIE pledge lands |
| `Activated` | borrower | debt | QIELend reports debt and the pledge goes live |
| `Rescued` | borrower, caller | repaid, tip, debtAfter | a rescue repays part of the loan |
| `Released` | borrower, backer | amount, why | the remainder goes back to the backer |
| `PriceDisagree` | | feedPrice, poolPrice, feedAge | a fresh feed and the pool differ by more than the band |

## Honesty ledger

Rendered from [`docs/pipeline/claims.json`](docs/pipeline/claims.json).

| Claim | Status | Evidence |
|---|---|---|
| KinVault is deployed and source-verified on QIE mainnet | VERIFIED (T3) | [deploy tx](https://mainnet.qie.digital/tx/0xc1b73418e090c5c3b64d3d38af1fcaf0ecf2504c6e42470840aa5e808ad269b4); explorer `is_verified` true, partial match |
| A caller with no relationship to the loan pressed Rescue and the vault repaid part of a QIELend loan | VERIFIED (T3), on TEAM wallets only | [rescue tx](https://mainnet.qie.digital/tx/0xb78138a7ac3e76f5aab992fd51ef1b9bed77a57b4aa1f9c0b6e0e3054563e86a) |
| The borrower repaid in full after the rescue | VERIFIED (T3), TEAM wallet | [repay tx](https://mainnet.qie.digital/tx/0xdcb5160db3d8c1e5b5388c8028cd781030e7208ea5d9f182416020218d04a85a) |
| The unused pledge was released to the backer | VERIFIED (T3), TEAM wallets | [release tx](https://mainnet.qie.digital/tx/0x250c4af53af8e4d9c75f06630f0bf01a3359f2843f62e83cfedd77e3ef697ad4) |
| A third party repaid a QIELend loan before Kinline existed | VERIFIED (T3), our own probe | [probe tx](https://mainnet.qie.digital/tx/0x80a5c88728850eca7c029d09e414d8b8e49251bbaa4e205590b5b3a1db3cdd49) |
| A second press is refused (Cooldown, then Healthy) | UNVERIFIABLE as a transaction | Refusals are reverted read-only calls, so there is no transaction to cite; the calls and revert data are in `evidence/proof-txs.json` |
| No liquidation has ever fired on QIELend | UNVERIFIABLE by one transaction | The count (0) is recomputed from explorer logs by `pnpm verify-claims` at a pinned block |
| The QIE/USD feed is stale and the guard accepts it only because the pool agrees | VERIFIED (T3) | `evidence/claims.json` (`feed-age`, `feed-pool-gap`) |
| Kinline has real external users | NOT_CLAIMED | The census lists no external address (`"external": []`) |

## What is live and what is not

| Part | State today |
|---|---|
| KinVault on mainnet | Live, immutable, no admin |
| Web app | Live at [kinline-eta.vercel.app](https://kinline-eta.vercel.app), stateless: every number is read from chain or the explorer on request |
| Gas drip for visiting wallets | Off on the public deployment. `/api/dust` answers `503 DISABLED` because no signing key is set on the host |
| Keeper | Unarmed. A scheduled GitHub Actions job runs one read-only pass every 5 minutes with an unfunded key and presses nothing. Anyone can press Rescue by hand |
| Outside users | None yet |

The longer list of known limits, each with its reason, is in [`LIMITATIONS.md`](LIMITATIONS.md). The ones a judge should know first:

- Every participant so far is a TEAM wallet, and demand is zero.
- The price guard reads spot prices, so it bounds manipulation and does not remove it. A dump inside the band lets a rescue run at the lower price, and a sandwich around it loses money for the attacker, who only receives the tip.
- Health is the vault's own guarded reading of qWQIE collateral against QUSDC debt, not QIELend's full liquidity check.
- The cooldown is per pledge slot, so a new pledge and activation can be rescued in the same block.
- These are properties of deployed, verified, immutable bytecode. Fixing any of them needs a new deployment.

## Status legend

| Colour | State token | Meaning |
|---|---|---|
| `#6dc799` green | good / Rescued / 1.5 target | Settled: a rescue went through, a transaction is done, or the loan sits on the settled line |
| `#e68488` red | bad / TEAM / 1.25 rescue line | Refused, failed or under the rescue line; also marks team-run activity so it is never mistaken for outside use |
| `#f3ae51` amber | warn / pending | Needs attention or waiting: pledge pending, gas needed, read this first |
| `#90b3e7` blue | info | Information only: recompute commands, transaction in flight |
| `#c0baaf` grey | neutral | No state to report |

## Screenshots

| Rescue list | Census |
|---|---|
| ![Rescue list](docs/images/rescue.png) | ![Census](docs/images/census.png) |
| **Proof page** | **Status truth** |
| ![Proof page](docs/images/proof.png) | ![Status truth](docs/images/status-truth.png) |

## Setup and verification

Requirements: Node 22 or newer, pnpm 10, and for the contract tier Foundry (`forge`, `cast`).

**Tier 0, offline, no keys.** Typecheck plus every unit suite, the same command CI runs:

```bash
git clone https://github.com/dmustapha/kinline
cd kinline
pnpm install --frozen-lockfile
bash scripts/verify.sh            # -> VERIFY-OK (offline tiers; live tier not run)
```

**Tier 1, read-only against mainnet, no keys.**

```bash
pnpm verify-claims                # re-derives evidence/claims.json from chain logs
pnpm test:web:live                # read-only live integration tests
pnpm test:contracts               # forge fork tests against the deployed vault (Foundry needed)
bash scripts/clean-room.sh        # fresh clone, secret scan, offline gate, regenerate the claims and diff them
```

> Every command above passes from a clean clone with no extra flags.

**Tier 2, hosted.** The live app at [kinline-eta.vercel.app](https://kinline-eta.vercel.app) and the vault on the explorer.

**Run the app locally.**

```bash
pnpm build:web
pnpm --filter @kinline/web exec next start -p 3917    # then open http://localhost:3917
```

With no environment set, the app reads the committed `deployments/mainnet.json`, so it shows the real vault. Every variable is documented in [`.env.example`](.env.example). No key is needed to browse, recompute or dry-run a rescue.

## Tests

| Suite | Command | What it asserts |
|---|---|---|
| Contract, mainnet fork (68) | `pnpm test:contracts` | The deployed bytecode at its real address: pledge, activate, rescue, release and refund paths; QIELend codes 12, 13 and 9 revert; the ABI has no destination-taking function; 21 adversarial classes (pool dump and pump around a rescue, stale-feed boundary, slot squatting, reentrancy through the real router, record gaming), each with a loss bound |
| Keeper and drip core (60 pass, 1 skipped) | `pnpm test:ts` | The keeper presses only the three allowed actions, never sends unarmed, survives a corrupt or future state file, a reorg, a stuck nonce and a lost lock; the drip cap holds at exactly 0.30 QIE |
| Web unit (332 pass, 11 skipped) | `pnpm test:web` | Health maths, the dry-run gate, the byte-for-byte builder check, the census tiers, the drip route under abuse, the status-truth decoder, copy rules (no em dashes in shipped text), design tokens |
| Live, read-only (12) | `pnpm test:web:live` | The same code against QIE mainnet; excluded from the default gate on purpose |
| Browser, Playwright (26 pass, 1 skipped) | `pnpm e2e` | The journeys with an injected wallet that refuses writes, five viewports, slow network and RPC failover |

The skipped tests are the live tier, which only runs under `RUN_LIVE=1`.

## Project structure

```
contracts/      KinVault and PriceGuard (Solidity 0.8.24, Foundry); fork tests run against the deployed address
web/            Next.js 15 app: pages, API routes (health, census, claims, dust, status-truth), tests
scripts/keeper/ the keeper (activate, rescue, release only) and its tests
scripts/dust/   the drip cap logic shared by the API route and its tests
scripts/        verify-claims, census, clean-room, the one-command gate (verify.sh), deploy and seed scripts
adapters/qie/   the only place that knows QIE endpoints: chain, explorer, QIELend builder
shared/         the KinVault ABI used by the app and the keeper
deployments/    mainnet.json (address, block, tx) and the exact standard-json used for verification
evidence/       claims.json, census.json, proof-txs.json and the spend ledger, all regenerated from chain
deploy/keeper/  systemd unit, logrotate and installer for running the keeper on a small VM
docs/runbook/   deploy, keeper, seed, web and demo runbooks
submission/     proof.md (every transaction), JUDGES.md, JUDGE_GUIDE.md, FEEDBACK.md
```

## Documentation

- [`JUDGE.md`](JUDGE.md): the two-minute proof path, one command per claim
- [`submission/JUDGES.md`](submission/JUDGES.md) and [`submission/JUDGE_GUIDE.md`](submission/JUDGE_GUIDE.md): where to start and what to click
- [`submission/FEEDBACK.md`](submission/FEEDBACK.md): questions a reviewer asked, the answer, and what changed
- [`LIMITATIONS.md`](LIMITATIONS.md): scope and every known limit with its reason
- [`SECURITY.md`](SECURITY.md): threat matrix and what is not defended against
- [`DECISIONS.md`](DECISIONS.md): one record per load-bearing choice
- [`CLAIMS.md`](CLAIMS.md) and [`PROOF.md`](PROOF.md): every headline number and how to recompute it
- [`HONESTY-LEDGER.md`](HONESTY-LEDGER.md): dated corrections and disclosures
- [`PROPOSALS.md`](PROPOSALS.md): ideas for later, not built and not claimed
- [`SUBMISSION_STATUS.md`](SUBMISSION_STATUS.md): what works today
- [`DESIGN_SYSTEM.md`](DESIGN_SYSTEM.md): the visual system
- [`CHANGELOG.md`](CHANGELOG.md)

## Tech stack

Solidity 0.8.24 with Foundry (via-IR, optimizer 200, Paris), one 342-line vault and a 44-line price guard, no dependencies beyond QIELend, QIEDEX and the QIE oracle interfaces. Next.js 15 with React 19, Tailwind 4 and viem 2 for the app; Vitest and Playwright for tests. The keeper is a TypeScript script run with tsx. Hosted on Vercel as a stateless app with no database.

## License

MIT. See [LICENSE](LICENSE).
