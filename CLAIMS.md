# CLAIMS: every headline number and the command that recomputes it

Source of truth: `evidence/claims.json`, written by `pnpm verify-claims` from live QIE mainnet (chain 1990) state, read only. The verifier never reads `evidence/claims.json` back. Every surface that quotes a number imports it from that file or from a fresh run; no number is typed by hand.

Values below were recomputed at block 12258287 (the forge text quoted block 12256128; the headline counts are identical at both blocks, the feed age and prices move with the chain). Re-run `pnpm verify-claims` to refresh; the figures in the video and the README are re-read at recording time (PRD survivor PRD-3).

| claim id | claim | value at block 12258287 | recompute command | status |
|---|---|---|---|---|
| `feed-age` | age of the QIE/USD feed's latest round | 92189 seconds | `cast call 0x3Bc617cF3A4Bb77003e4c556B87b13D556903D17 "latestRoundData()(uint80,int256,uint256,uint256,uint80)" --rpc-url https://rpc5mainnet.qie.digital`, then block timestamp minus `updatedAt` | VERIFIED (verify-claims, read only) |
| `feed-price` | QIE/USD feed price | 0.16965346 USD | same `latestRoundData()` call, answer divided by 1e8 | VERIFIED |
| `pool-price` | WQIE/QUSDC pool spot price | 0.168430973981320919 USD | `cast call 0x73a3cCF7da7e473ed2e9994aE764f0E30f4e4DFe "getReserves()(uint112,uint112,uint32)" --rpc-url https://rpc5mainnet.qie.digital`, reserve1 (6 decimals) over reserve0 (18 decimals) | VERIFIED |
| `feed-pool-gap` | gap between feed price and pool price | 72 bps | derived from `feed-price` and `pool-price` | VERIFIED (inside the 500 bps band, ADR D-17) |
| `qusdc-cash` | QUSDC cash held by the qQUSDC market | 4012.966865 QUSDC | `cast call 0x3EcD3b3fa22Cc251301BA78F4Ba014f78B6FE542 "getCash()(uint256)" --rpc-url https://rpc5mainnet.qie.digital` | VERIFIED |
| `qwqie-cf` | qWQIE collateral factor | 0.5 | `cast call 0x69a31E3D361C69B37463aa67Ef93067dC760fBD4 "markets(address)(bool,uint256)" 0x25A9bD97C90161A622a75A4Fd87ea0e7507324CA --rpc-url https://rpc5mainnet.qie.digital` | VERIFIED |
| `borrowers-ever` | distinct borrowers ever on qQUSDC | 14 | Blockscout `module=logs&action=getLogs` on qQUSDC, `Borrow` topic0, `toBlock` pinned, count distinct borrowers (`pnpm verify-claims`) | VERIFIED. Replaces the retracted "13". |
| `borrowers-live` | addresses holding live debt now | 5 | `borrowBalanceStored(address)` on qQUSDC for each distinct borrower | VERIFIED |
| `liquidations-ever` | `LiquidateBorrow` events ever on qQUSDC | 0 | Blockscout `getLogs` on qQUSDC, `LiquidateBorrow` topic0 | VERIFIED. No liquidation has ever fired; Kinline never claims it saved a loan. |
| `repays-total` | `RepayBorrow` events ever on qQUSDC | 47 | Blockscout `getLogs` on qQUSDC, `RepayBorrow` topic0 | VERIFIED. Replaces the retracted "60". |
| `repays-third-party` | `RepayBorrow` events where payer differs from borrower | 1 | same logs, payer not equal to borrower | VERIFIED. The one is our own Phase 0 probe (tx 0x80a5c88728850eca7c029d09e414d8b8e49251bbaa4e205590b5b3a1db3cdd49), so no outsider has repaid for another borrower. |

## Wording rules (ARCHITECTURE 20.2)

- Say "14 borrowers ever, 5 holding live debt, 47 repayments ever, and 1 third-party repay, which is our own probe". Never "13", never "60", never "0 of 60".
- Never say "nobody has ever repaid someone else's loan": one repay exists and it is ours.
- QIELend's other borrowers are market context, never Kinline users. TEAM wallets are never counted as users.
- Vault checks (`vault-code`, `vault-params`) are skipped until `KIN_VAULT_ADDRESS` is set after the Phase 1 deploy.

## Machine copy

`docs/pipeline/claims.json` is the machine stub (`{"claims": []}`) that the verify phase fills and the deploy phase renders.
