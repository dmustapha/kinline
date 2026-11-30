# PROOF - what is real, and how to check it

project_type: `onchain` · proof kinds accepted for this project: `onchain_tx`, `live_metric`, `api_receipt` · live: https://kinline-eta.vercel.app

Every headline claim below names the surface it lives on, the tier a tester actually measured on that surface, and the proof a stranger can re-check. A claim with no valid proof is listed as UNPROVEN and says why - it is never rounded up.

## Headline claims (7: 5 proven · 2 unproven-disclosed · 0 blocked)

| ID | Claim | Surface | Measured tier | Proof kind | Proof | Status |
|---|---|---|---|---|---|---|
| vault-deployed | KinVault is deployed on QIE mainnet (1990); the explorer lists its source as verified with a partial match, and scripts/wire/bytecode-match.sh re-derives the match outside the immutables. | chain:qie-mainnet | n/a (non-route) | onchain_tx | https://mainnet.qie.digital/tx/0xc1b73418e090c5c3b64d3d38af1fcaf0ecf2504c6e42470840aa5e808ad269b4 (re-derive: cast receipt 0xc1b73418e090c5c3b64d3d38af1fcaf0ecf2504c6e42470840aa5e808ad269b4 status --rpc-url https://rpc5mainnet.qie.digital) | proven |
| rescue-fired | A caller with no relationship to the loan pressed Rescue and the vault repaid part of a QIELend loan (RepayBorrowBehalf code 0). Caller, borrower and backer are all TEAM wallets, so this is one test rescue, not a user. | chain:qie-mainnet | n/a (non-route) | onchain_tx | https://mainnet.qie.digital/tx/0xb78138a7ac3e76f5aab992fd51ef1b9bed77a57b4aa1f9c0b6e0e3054563e86a (re-derive: cast receipt 0xb78138a7ac3e76f5aab992fd51ef1b9bed77a57b4aa1f9c0b6e0e3054563e86a status --rpc-url https://rpc5mainnet.qie.digital) | proven |
| full-repay | The borrower repaid the loan in full after the rescue (TEAM wallet). | chain:qie-mainnet | n/a (non-route) | onchain_tx | https://mainnet.qie.digital/tx/0xdcb5160db3d8c1e5b5388c8028cd781030e7208ea5d9f182416020218d04a85a (re-derive: cast receipt 0xdcb5160db3d8c1e5b5388c8028cd781030e7208ea5d9f182416020218d04a85a status --rpc-url https://rpc5mainnet.qie.digital) | proven |
| pledge-released | The unused pledge was released back to the backer after repay (TEAM wallets). | chain:qie-mainnet | n/a (non-route) | onchain_tx | https://mainnet.qie.digital/tx/0x250c4af53af8e4d9c75f06630f0bf01a3359f2843f62e83cfedd77e3ef697ad4 (re-derive: cast receipt 0x250c4af53af8e4d9c75f06630f0bf01a3359f2843f62e83cfedd77e3ef697ad4 status --rpc-url https://rpc5mainnet.qie.digital) | proven |
| probe-third-party-repay | A third party repaid a QIELend loan on behalf of the borrower before Kinline existed (our Phase-0 probe; this is the call the vault reuses). | chain:qie-mainnet | n/a (non-route) | onchain_tx | https://mainnet.qie.digital/tx/0x80a5c88728850eca7c029d09e414d8b8e49251bbaa4e205590b5b3a1db3cdd49 (re-derive: cast receipt 0x80a5c88728850eca7c029d09e414d8b8e49251bbaa4e205590b5b3a1db3cdd49 status --rpc-url https://rpc5mainnet.qie.digital) | proven |
| refusals | A second press is refused (Cooldown, then Healthy). | chain:qie-mainnet | n/a (non-route) |  | - (limitation: Refusals are reverted read-only calls, so there is no transaction to cite. The calls and their revert data are recorded in evidence/proof-txs.json (refusal-cooldown block 12262356, refusal-healthy block 12263437). The public RPC serves archive state, so both re-derive on demand at those blocks (rechecked 2026-11-30: Cooldown() 0xb0782df7, then Healthy(1499994057381920178) 0xe2c7262c).) (re-derive: cast call 0xedf560be4cd840f4cf1b31f980567e9ee9d67873 "rescue(address)" 0x85dc8944ED69055938B61a5b6478045Dffca47dF --from 0x6e0956A15994e964B558505820E433F3bda89363 --block 12262356 --rpc-url https://rpc5mainnet.qie.digital (then --block 12263437)) | UNPROVEN (disclosed) |
| no-liquidations | No LiquidateBorrow event has ever fired on QIELend; Kinline has not prevented a liquidation. | chain:qie-mainnet | n/a (non-route) |  | - (limitation: An absence of events is not provable by one transaction. The count (0) is recomputed from Blockscout logs by pnpm verify-claims at a pinned block and is in evidence/claims.json.) (re-derive: pnpm verify-claims) | UNPROVEN (disclosed) |

## Supporting claims (not headline)

- feed-stale [VERIFIED]: The QIE/USD feed is stale at the snapshot block; the guard accepts it only because the pool corroborates it, so PriceDisagree has never fired.

## Explicitly NOT claimed

- demand: Kinline has real external users. - not asserted

## Live surface universe (17 real-user routes)

| Surface | Measured tier | Mode |
|---|---|---|
| / | T3 | live |
| /api/census | T3 | live |
| /api/claims | T3 | live |
| /api/dust | T4 | failed |
| /api/health | T3 | live |
| /api/status-truth | T4 | live |
| /app | T3 | live |
| /app/borrow | T4 | live |
| /app/pledge | T4 | live |
| /app/rescue | T3 | live |
| /census | T3 | live |
| /demo | T3 | live |
| /keeper | T3 | live |
| /proof | T3 | live |
| /rescue/[borrower] | T4 | live |
| /skin | T3 | live |
| /status-truth | T3 | live |

_Tier ladder: T0 untouched · T1 liveness · T2 asserted · T3 exact-value/re-derivable · T4 adversarial. A headline needs its surface at T3-live or better._
