# 03 Seed the demo (S6): TEAM positions built by real borrows

Every position is built by real QIELend borrows. Nothing is faked and no price is moved. All wallets are TEAM wallets and are labelled in `team-wallets.json`. Money rule: no send before Dami confirms funds and the spend limit; hard stop 7.5 QIE cumulative deployer outflow (PLAN.md Appendix B).

## What was done, with the real numbers
| Step | What | Result |
|---|---|---|
| Fund (task 2.2) | Deployer sends 3.35 QIE to TEAM A, 2.07 to TEAM B, 0.05 to R1, 0.40 to R2, 0.05 to the caller | 5 transfers, all status 1 |
| TEAM A near line (2.3) | wrap, approve, supply, enter market, borrow: `SEED_QIE=3 SEED_TARGET_HF=1.18` | health about 1.18, debt 213915 raw QUSDC units at the dry run |
| R1 pledge (2.4) | TEAM R1 pledges QUSDC for TEAM A, then `activate` | activates only against real debt |
| TEAM B and R2 (2.5) | TEAM B borrows; TEAM R2 pledges plain QIE, the vault swaps it to QUSDC behind a price floor | 0.35 QIE became a 0.05872 QUSDC pledge |
| Dry run (2.6) | guardedPrice and previewRescue read-only | repaid 45640, tip 2282, allowed true |
| Rescue (2.7) | TEAM CALLER (stranger role) presses `rescue` | tx 0xb78138a7..., Rescued event, no QIELend Failure topic |
| Refusals (2.8) | second press right after, and 65 minutes later | `Cooldown()` then `Healthy(uint256)` |
| Close (2.9) | TEAM B and TEAM A repay in full, release, redeem, unwrap | record TEAM A (1, 1, 45640), cap 1500000 |

## Commands
```bash
cd kinline   # the repository root
SEED_ADDRESS=<team-a-address> SEED_QIE=3 SEED_TARGET_HF=1.18 pnpm seed:plan        # prints the plan, sends nothing
rg -q 'Dami confirmed funds and spend limit' HONESTY-LEDGER.md && KIN_SPEND_CONFIRMED=yes SEED_QIE=3 SEED_TARGET_HF=1.18 pnpm seed:execute
```
The execute step reads the team key from the gitignored `.env.team` (never printed) and sends only the steps that are missing. If the position does not land in the 1.10 to 1.24 band it exits with `SEED_UNREACHABLE`; nothing is shown as if it worked.

## Verify by chain state, not by receipts
```bash
R=https://rpc5mainnet.qie.digital; V=0xedf560be4cd840f4cf1b31f980567e9ee9d67873
cast call $V "records(address)(uint32,uint32,uint128)" <team-a-address> --rpc-url $R      # (1, 1, 45640)
cast call $V "pledgeCap(address)(uint256)" <team-a-address> --rpc-url $R                    # 1500000
```
Record every send with `rec <label> <tx>` (see `01-deploy.md`) and every deployer outflow with the `ledger` helper in `scripts/ops/common.sh`.

## If a borrow prints success but debt is 0
QIELend returned a Failure code with status 1 (the status-truth contradiction). Read the Failure topic, decide on the cause, and stop and ask Dami before any extra spend. Never substitute a fabricated position, a testnet loan or a mocked health value.

Seed limits (enforced before any network read): `SEED_TARGET_HF` must be between 1.10 and 1.24 and `SEED_QIE` above 0 and at most 5. A re-run after a partial failure skips the wrap and approve steps that already cover the amount.
