# Kinline

**A relative's pledge that can repay one person's QIELend loan, and nothing else.**

> The pledge can repay one loan, and nothing else. Whatever it does not spend goes back to the backer, and whoever presses Rescue receives a 5 percent tip.

[![QIE mainnet](https://img.shields.io/badge/QIE-mainnet%20chain%201990-f3ae51)](https://mainnet.qie.digital/address/0xedf560be4cd840f4cf1b31f980567e9ee9d67873)
[![License: MIT](https://img.shields.io/badge/license-MIT-c0baaf)](LICENSE)
[![Solidity 0.8.24](https://img.shields.io/badge/solidity-0.8.24-90b3e7)](contracts/src/KinVault.sol)
[![Next.js 15](https://img.shields.io/badge/next.js-15-6dc799)](web/package.json)

**[Live app](https://kinline-eta.vercel.app)** · **[Proof page](https://kinline-eta.vercel.app/proof)** · **[Verify in 60 seconds](#verify-it-yourself-in-60-seconds)** · **[Two-minute judge path](JUDGE.md)** · **[Run it locally](#setup-and-verification)**

Built for QIE Hackathon 3.0 (Mainnet Edition) in a fresh repository started on 2026-11-29; no code is reused from earlier projects. Everything below runs on QIE mainnet, chain 1990.

![Kinline landing page](docs/images/home.png)

## Read this first

Every backer and every presser so far is ours. The deployer, the two demo borrowers, the two backers, the two rescue callers (one of them a cold wallet made on Nov 30 and funded with gas by our deployer), the gas-drip wallet and the keeper wallet are listed in [`team-wallets.json`](team-wallets.json) and labelled TEAM on every page. One address that is not ours has been touched: on Nov 30 our own pledge rescued a real QIELend borrower, `0x8cda928514d6f03a2f3b6d0c592bd45c92218300`, who never asked for it and took no action. The live census lists that borrower as its one external address; it is not a user, and Kinline has no outside users yet. No liquidation has ever fired on QIELend, and Kinline does not claim to have saved or prevented one. What the mainnet transactions prove is that the mechanism works against the real QIELend market, including on a loan we do not own, not that anyone outside the team has chosen to use it.

## Judge in 2 minutes

1. Open the live app at https://kinline-eta.vercel.app and press "See loans near the line": TEAM positions first, then every open QIELend loan read live.
2. Open https://kinline-eta.vercel.app/proof for the vault, the 29 transactions recorded through Nov 29 in order and a recompute command beside each number (the Nov 30 rescues are in the table under [On mainnet](#on-mainnet)).
3. Open the rescue of a real third-party loan on the explorer, https://mainnet.qie.digital/tx/0xeb8028a0951c7ed55035c0d4198bef3662f95c7b9b956b332e4cd45a3cc9f2d5, and find `Rescued` next to QIELend's `RepayBorrow` for borrower `0x8cda...8300`, which is not ours.
4. Run the five read-only commands in [Verify it yourself in 60 seconds](#verify-it-yourself-in-60-seconds), or the ten rows in [JUDGE.md](JUDGE.md).

## The problem

QIELend is the lending market on QIE. You lock QIE and borrow QUSDC (the QIE dollar) against it. If the price of QIE drops, your health factor falls, and below 1.0 anyone can liquidate you. Three things make that worse on QIE today.

1. **The price behind every loan goes stale.** For most of the build the QIE/USD feed QIELend reads was more than a day old (`feed-age` 145,629 seconds, about 40 hours, at block 12,273,044). That figure is the committed snapshot in [`evidence/claims.json`](evidence/claims.json). The feed updated on Nov 30 at about 18:40 UTC; a recompute at block 12,292,043 ([`submission/claims-recompute-block-12292043.json`](submission/claims-recompute-block-12292043.json)) reads 15,590 seconds. A borrower cannot count on the number that decides their liquidation being fresh. Kinline does not fix the feed: its rescue reads the lower of the feed and the QIEDEX pool price, and refuses to act on a stale price the pool does not corroborate.
2. **Help cannot be targeted.** A relative who wants to help today has to send money to the borrower, who can spend it on anything. Nothing lets them say "this money may only repay that loan".
3. **Nobody is watching.** A loan drifts toward the line overnight, and there is no one obliged to act. Kinline's answer is that anyone may press Rescue and is paid a small tip for it; our own keeper script can press too, but it runs unarmed today.

## How Kinline works

A backer (a relative, a friend, anyone) locks a small pledge for one named borrower in a vault. The pledge sits idle until the borrower's loan gets close to liquidation. Then anyone, including a stranger on their phone, can press Rescue, and the vault repays part of that one loan directly into QIELend. The money can go to three places only: the borrower's QIELend debt, back to the backer, or a 5 percent tip to whoever pressed Rescue.

Why not just send the money? Money sent to the borrower can be spent on anything, and it has to be sent before anyone knows whether the loan will need it. A pledge waits, can only reach that one loan, and whatever it does not spend goes back to the backer.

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
| L5 Standing record | Every rescue and release is an event plus an on-chain record that raises the next pledge cap. A public census recomputes it from logs. | `KinVault.sol:71` (`records`) |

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

# 3. A rescue repaid a real third-party QIELend loan, pressed by a cold wallet (TEAM CALLER-COLD) that is neither the borrower nor the backer.
curl -s https://mainnet.qie.digital/api/v2/transactions/0xeb8028a0951c7ed55035c0d4198bef3662f95c7b9b956b332e4cd45a3cc9f2d5 | jq -r '[.status,.method,.from.hash]|join(" ")'
# -> ok rescue 0x1C4Be73B603f5060e5Aa0c1e84Accc11D427c726

# 4. The census recomputes live and counts TEAM wallets as TEAM. Its one outside address is the rescued third-party borrower, who took no action.
curl -s https://kinline-eta.vercel.app/api/census.json | jq '{headline, external}'
# -> {"headline": "5 addresses appear in Kinline so far: 4 are our own team wallets, 0 were funded by us, and 1 is outside. Outside addresses that acted: 0. Outside borrowers rescued: 1. ...", "external": ["0x8cda928514d6f03a2f3b6d0c592bd45c92218300"]}

# 5. Re-derive every headline number from chain logs (16 borrowers ever, 53 repays, 5 third-party, all 5 ours, 0 liquidations, at block 12,292,043).
git clone https://github.com/dmustapha/kinline && cd kinline && pnpm install && pnpm verify-claims
```

[`JUDGE.md`](JUDGE.md) has ten more rows, each with one command, the expected output and the block it was last read at.

## On mainnet

| What | Address or transaction | Explorer |
|---|---|---|
| KinVault | `0xedf560be4cd840f4cf1b31f980567e9ee9d67873` (block 12,261,151) | [address](https://mainnet.qie.digital/address/0xedf560be4cd840f4cf1b31f980567e9ee9d67873) |
| Deploy | `0xc1b73418e090c5c3b64d3d38af1fcaf0ecf2504c6e42470840aa5e808ad269b4` | [tx](https://mainnet.qie.digital/tx/0xc1b73418e090c5c3b64d3d38af1fcaf0ecf2504c6e42470840aa5e808ad269b4) |
| First rescue (TEAM caller, TEAM loan, repaid 0.04564 QUSDC, tip 0.002282) | `0xb78138a7ac3e76f5aab992fd51ef1b9bed77a57b4aa1f9c0b6e0e3054563e86a` | [tx](https://mainnet.qie.digital/tx/0xb78138a7ac3e76f5aab992fd51ef1b9bed77a57b4aa1f9c0b6e0e3054563e86a) |
| Cold-wallet press on the live site (TEAM CALLER-COLD, TEAM loan, health 1.18 to 1.4999, repaid 0.03794 QUSDC, tip 0.001897) | `0x74b6df651a01fdd100a133f2bed94a32e1b4625c42d3cd7bd4ac2cc8a209cbe9` | [tx](https://mainnet.qie.digital/tx/0x74b6df651a01fdd100a133f2bed94a32e1b4625c42d3cd7bd4ac2cc8a209cbe9) |
| Rescue of a real third-party QIELend loan (borrower `0x8cda...8300`, not ours; TEAM backer and presser; health about 1.125 to 1.50, repaid 0.014924 QUSDC, tip 0.000746) | `0xeb8028a0951c7ed55035c0d4198bef3662f95c7b9b956b332e4cd45a3cc9f2d5` | [tx](https://mainnet.qie.digital/tx/0xeb8028a0951c7ed55035c0d4198bef3662f95c7b9b956b332e4cd45a3cc9f2d5) |
| Fourth rescue (TEAM CALLER-COLD on the re-armed TEAM loan, repaid 0.037913 QUSDC) | `0xeef4ec81684f366de102916c18f88f4e0dbd9a8a697c2d583eed5680a64e666d` | [tx](https://mainnet.qie.digital/tx/0xeef4ec81684f366de102916c18f88f4e0dbd9a8a697c2d583eed5680a64e666d) |
| Borrower repaid in full after the rescue | `0xdcb5160db3d8c1e5b5388c8028cd781030e7208ea5d9f182416020218d04a85a` | [tx](https://mainnet.qie.digital/tx/0xdcb5160db3d8c1e5b5388c8028cd781030e7208ea5d9f182416020218d04a85a) |
| Unused pledge released to the backer | `0x250c4af53af8e4d9c75f06630f0bf01a3359f2843f62e83cfedd77e3ef697ad4` | [tx](https://mainnet.qie.digital/tx/0x250c4af53af8e4d9c75f06630f0bf01a3359f2843f62e83cfedd77e3ef697ad4) |
| First third-party `repayBorrowBehalf` on QIELend (our probe, before the vault existed) | `0x80a5c88728850eca7c029d09e414d8b8e49251bbaa4e205590b5b3a1db3cdd49` | [tx](https://mainnet.qie.digital/tx/0x80a5c88728850eca7c029d09e414d8b8e49251bbaa4e205590b5b3a1db3cdd49) |
| Second press refused | no transaction: a read-only call 6 blocks after the rescue reverts `Cooldown()` (`0xb0782df7`), recorded in [`evidence/proof-txs.json`](evidence/proof-txs.json) | |

The 29 transactions recorded through Nov 29, in order, are on the [proof page](https://kinline-eta.vercel.app/proof) and in [`submission/proof.md`](submission/proof.md). The Nov 30 re-arm (wrap, approve, mint, borrow) is in [`evidence/spend-ledger.json`](evidence/spend-ledger.json); the Nov 30 pledges and rescues, including the fourth rescue `0xeef4ec81`, have no ledger row and are cited by hash in the table above, each with its explorer link; the vault has emitted 4 `Rescued` and 2 `Released` events in all.

Source verification: the explorer lists KinVault as verified with a partial match (`is_verified` true, `is_fully_verified` false). Two re-submissions did not change the badge, and Sourcify has no chain 1990. To check the source is the deployed code yourself, `bash scripts/wire/bytecode-match.sh` compiles the committed standard-json input with solc 0.8.24 and prints `MATCH-OUTSIDE-IMMUTABLES`.

## How QIE is used

| Mechanic | QIE component and exact call |
|---|---|
| The pledge asset: QIE Stable Coin (QUSDC) | Pledges, repayments and tips are QUSDC at `0x3F43DA82eC9A4f5285F10FaF1F26EcA7319E5DA5` |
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
- **Caps come from history.** A pledge above the borrower's cap reverts `OverCap(cap)`. The cap is 0.50 QUSDC plus 0.50 per past rescue or release, up to ten (5.50 QUSDC). The history is a display, not a trust score: one wallet can raise it by looping pledges.

## Security architecture

| Layer | Mechanism | Enforcement point |
|---|---|---|
| Contract | Reentrancy lock on every function that moves funds (`activate` moves none and only reads QIELend) | `nonReentrant` in `KinVault.sol` |
| Contract | Balance-delta accounting, so a direct token transfer cannot inflate a pledge | `KinVault.sol` `pledgeQUSDC`, `rescue` |
| Contract | Price floor on QIE swaps (feed times 0.95 times 0.98 in the worst case) | `PriceGuard.sol`, `KinVault.sol:148` |
| App | Dry run (`eth_call`) of the exact call before the Rescue, Release, Refund and borrow-step buttons light; pledge buttons check the amount and the cap locally first | `web/lib/vault.ts`, `web/components/RescuePanel.tsx` |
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

<!-- honesty-table:begin (generated by utils/honesty-table.sh from the claims ledger, same derivation as PROOF.md; never hand-edit) -->
## What is real vs mocked or parked

Every capability this project claims, with its honest status, derived from the claims ledger by the same pass that writes PROOF.md (so the two cannot disagree).
REAL: proven (headline proof re-checked; supporting evidence cited). MOCKED: runs on synthetic data. SELF-REPORTED: our assertion, no independent artifact. PARKED: promised, not built. UNPROVEN: built, not independently verifiable. NOT CLAIMED: explicitly not asserted.

| ID | Capability | Scope | Status | Evidence or limitation |
|---|---|---|---|---|
| vault-deployed | KinVault is deployed on QIE mainnet (1990); the explorer lists its source as verified with a partial match, and scripts/wire/bytecode-match.sh re-derives the match outside the immutables. | headline | REAL | https://mainnet.qie.digital/tx/0xc1b73418e090c5c3b64d3d38af1fcaf0ecf2504c6e42470840aa5e808ad269b4 |
| rescue-fired | The first vault rescue: a caller with no role in the loan pressed Rescue and the vault repaid part of a QIELend loan (RepayBorrowBehalf code 0). Caller, borrower and backer are all TEAM wallets, so this is a test rescue, not a user. | headline | REAL | https://mainnet.qie.digital/tx/0xb78138a7ac3e76f5aab992fd51ef1b9bed77a57b4aa1f9c0b6e0e3054563e86a |
| cold-press | A wallet created minutes earlier, with no history, pressed Rescue through the live site and the vault repaid part of a QIELend loan (health 1.18 to 1.4999, repaid 0.03794 QUSDC, tip 0.001897). The presser (CALLER-COLD, gas from our deployer), the borrower and the backer are all TEAM wallets. | headline | REAL | https://mainnet.qie.digital/tx/0x74b6df651a01fdd100a133f2bed94a32e1b4625c42d3cd7bd4ac2cc8a209cbe9 |
| third-party-rescue | The vault repaid part of a real QIELend loan held by an address that is not ours (0x8cda928514d6f03a2f3b6d0c592bd45c92218300), lifting its guarded health from about 1.125 to 1.50 (repaid 0.014924 QUSDC, tip 0.000746). The backer and the presser are TEAM wallets; the borrower never asked for help and is not counted as a user. | headline | REAL | https://mainnet.qie.digital/tx/0xeb8028a0951c7ed55035c0d4198bef3662f95c7b9b956b332e4cd45a3cc9f2d5 |
| full-repay | The borrower repaid the loan in full after the rescue (TEAM wallet). | headline | REAL | https://mainnet.qie.digital/tx/0xdcb5160db3d8c1e5b5388c8028cd781030e7208ea5d9f182416020218d04a85a |
| pledge-released | The unused pledge was released back to the backer after repay (TEAM wallets). | headline | REAL | https://mainnet.qie.digital/tx/0x250c4af53af8e4d9c75f06630f0bf01a3359f2843f62e83cfedd77e3ef697ad4 |
| probe-third-party-repay | A third party repaid a QIELend loan on behalf of the borrower before Kinline existed (our Phase-0 probe; this is the call the vault reuses). | headline | REAL | https://mainnet.qie.digital/tx/0x80a5c88728850eca7c029d09e414d8b8e49251bbaa4e205590b5b3a1db3cdd49 |
| refusals | A second press is refused (Cooldown, then Healthy). | headline | UNPROVEN | Refusals are reverted read-only calls, so there is no transaction to cite. The calls and their revert data are recorded in evidence/proof-txs.json (refusal-cooldown block 12262356, refusal-healthy block 12263437). The public RPC serves archive state, so both re-derive on demand at those blocks (rechecked 2026-11-30: Cooldown() 0xb0782df7, then Healthy(1499994057381920178) 0xe2c7262c). |
| no-liquidations | No LiquidateBorrow event has ever fired on QIELend; Kinline has not prevented a liquidation. | headline | UNPROVEN | An absence of events is not provable by one transaction. The count (0) is recomputed from Blockscout logs by pnpm verify-claims at a pinned block and is in evidence/claims.json. |
| demand | Kinline has real external users (the one non-TEAM address in the live census is the borrower our pledge rescued; it took no action itself). | not claimed | NOT CLAIMED | not asserted |
| feed-stale | PriceDisagree has never fired. For most of the build the QIE/USD feed was more than a day old (145,629 s at block 12,273,044, the committed evidence/claims.json snapshot) and the guard accepted it only because the QIEDEX pool corroborated it; a recompute at block 12,292,043 (submission/claims-recompute-block-12292043.json) reads the feed fresh again at 15,590 s, 412 bps from the pool. | supporting | REAL | evidence/claims.json |
<!-- honesty-table:end -->

## Who would pay for this, and what is not built

Today nobody pays: the vault takes no fee, and the 5 percent tip goes to whoever presses Rescue. The parts below are plans, not claims.

- A lender's own retention tool. A market like QIELend loses a borrower at liquidation; a pledge that tops up the loan first keeps the loan open and the collateral in the market. The proposal in [`PROPOSALS.md`](PROPOSALS.md) is a protocol or treasury acting as the backer for new borrowers. It is not built and not agreed with anyone.
- Any Compound-style market. The rescue is one call, `repayBorrowBehalf`, which every Compound V2 market has, so the same vault design works beyond QIE.
- The deployed caps are deliberately small (0.50 to 5.50 QUSDC per borrower) because the contract is immutable and unaudited; a larger cap needs a new deployment and a review.

## What is live and what is not

| Part | State today |
|---|---|
| KinVault on mainnet | Live, immutable, no admin |
| Web app | Live at [kinline-eta.vercel.app](https://kinline-eta.vercel.app), no database: every number is read from chain or the explorer on request (each server instance keeps only rate limits and a short census cache in memory) |
| Gas drip for visiting wallets | Off on the public deployment. `/api/dust` answers `503 DISABLED` because no signing key is set on the host |
| Keeper | Unarmed. A GitHub Actions job with an unfunded key is scheduled for one read-only pass every 5 minutes and presses nothing; GitHub runs schedules best effort, and at submission the only pass on record was started by hand. Anyone can press Rescue by hand |
| Outside users | None yet. One real QIELend borrower was rescued by a TEAM pledge without taking any action |

The longer list of known limits, each with its reason, is in [`LIMITATIONS.md`](LIMITATIONS.md). The ones a judge should know first:

- Every backer and presser so far is a TEAM wallet, and demand is zero. The only non-TEAM address on chain is the borrower our pledge rescued, which the live census lists as its one outside address, with 0 outside addresses that acted and 1 outside borrower rescued.
- In a fast crash while the QIE/USD feed is more than a day old (it was for most of the build), a pool move of more than 5 percent makes `rescue` revert `FeedStaleUncorroborated` until the feed updates or the pool comes back. The guard refuses to act on a price nothing corroborates, so a rescue can be delayed exactly when prices move most.
- A borrower can press Rescue on their own loan and collect the 5 percent tip (at most about 0.024 QUSDC on a pledge at the 0.50 starting cap, 0.26 at the 5.50 ceiling).
- Anyone can take a borrower's single pledge slot with a minimum pledge, and the standing record behind the cap can be raised by one wallet looping pledge and release, so treat the cap history as a display, not as trust.
- Wallet connection is proven with a fresh signer discovered by the site over EIP-6963 (the cold-wallet press); a QIE Wallet or MetaMask extension session on chain 1990 has not been recorded yet.
- The price guard reads spot prices, so it bounds manipulation and does not remove it. A dump inside the band lets a rescue run at the lower price, and a sandwich around it loses money for the attacker, who only receives the tip.
- Health is the vault's own guarded reading of qWQIE collateral against QUSDC debt, not QIELend's full liquidity check.
- The cooldown is per pledge slot, so a new pledge and activation can be rescued in the same block.
- Kinline inherits the trust of what it calls. QIELend's comptroller admin is a single address with no contract code, so no timelock (`0x33a62B146026089dBCa9560E33521e9E0ad7004E`); the oracle has its own operator; QUSDC has a mint and burn role. If any of them changes under the vault, a pledge can still only repay the loan or go back to its backer: `declinePending` by the borrower, `release` after full repayment, or `refund` (open to anyone) after the pledge expires, 30 days at most from activation.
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
pnpm test:contracts               # forge fork tests against the deployed vault, pinned at block 12271465 (Foundry needed)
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
| Contract, mainnet fork (68 pass, pinned at block 12,271,465) | `pnpm test:contracts` | The deployed bytecode at its real address, on a fork pinned to one block so a fresh clone gets the same 68 whatever the chain does next: pledge, activate, rescue, release and refund paths; QIELend codes 12, 13 and 9 revert; the ABI has no destination-taking function; 21 adversarial classes (pool dump and pump around a rescue, stale-feed boundary, slot squatting, reentrancy through the real router, record gaming), each with a loss bound |
| Keeper and drip core (61 pass, 1 skipped) | `pnpm test:ts` | The keeper presses only the three allowed actions, never sends unarmed, survives a corrupt or future state file, a reorg, a stuck nonce and a lost lock; the drip cap holds at exactly 0.30 QIE |
| Web unit (433 pass, 12 skipped from a fresh clone) | `pnpm test:web` | Health maths, the dry-run gate, the byte-for-byte builder check, the census tiers, the drip route under abuse, the status-truth decoder, copy rules (no em dashes in shipped text), design tokens |
| Live, read-only (12) | `pnpm test:web:live` | The same code against QIE mainnet; excluded from the default gate on purpose |
| Browser, Playwright (26 pass, 1 skipped) | `pnpm e2e` | The journeys with an injected wallet that refuses writes, five viewports, slow network and RPC failover |

Eleven of the skipped web tests are the live tier, which only runs under `RUN_LIVE=1`; the twelfth checks a local design mirror (`DESIGN-V2/tokens.json`) that is not in the repo.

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
deploy/keeper/  systemd unit, logrotate and installer for a keeper VM (not deployed: no VM was obtained)
docs/runbook/   deploy, keeper, seed, web and demo runbooks
submission/     proof.md (every transaction), JUDGES.md, JUDGE_GUIDE.md, FEEDBACK.md
```

## Documentation

- [`JUDGE.md`](JUDGE.md): the two-minute proof path, one command per claim
- [`submission/JUDGES.md`](submission/JUDGES.md) and [`submission/JUDGE_GUIDE.md`](submission/JUDGE_GUIDE.md): where to start and what to click
- [`submission/FEEDBACK.md`](submission/FEEDBACK.md): questions a reviewer asked, the answer, and what changed
- [`LIMITATIONS.md`](LIMITATIONS.md): scope and every known limit with its reason
- [`FRICTION.md`](FRICTION.md): the real traps we hit building on QIE, each pinned to the line where it bit, and [`ORGANIZER-FEEDBACK.md`](ORGANIZER-FEEDBACK.md): the same notes written for the organisers
- [`SECURITY.md`](SECURITY.md): threat matrix and what is not defended against
- [`DECISIONS.md`](DECISIONS.md): one record per load-bearing choice
- [`CLAIMS.md`](CLAIMS.md) and [`PROOF.md`](PROOF.md): every headline number and how to recompute it
- [`HONESTY-LEDGER.md`](HONESTY-LEDGER.md): dated corrections and disclosures
- [`PROPOSALS.md`](PROPOSALS.md): ideas for later, not built and not claimed
- [`SUBMISSION_STATUS.md`](SUBMISSION_STATUS.md): what works today
- [`DESIGN_SYSTEM.md`](DESIGN_SYSTEM.md): the visual system
- [`CHANGELOG.md`](CHANGELOG.md)

## Tech stack

Solidity 0.8.24 with Foundry (via-IR, optimizer 200, Paris), one 342-line vault and a 44-line price guard, no dependencies beyond QIELend, QIEDEX and the QIE oracle interfaces. Next.js 15.5 with React 19, Tailwind 4 and viem 2 for the app; Vitest and Playwright for tests. The keeper is a TypeScript script run with tsx. Hosted on Vercel with no database.

## License

MIT. See [LICENSE](LICENSE).
