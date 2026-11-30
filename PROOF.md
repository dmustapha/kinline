# PROOF - what is real, and how to check it

project_type: `onchain` · proof kinds accepted for this project: `onchain_tx`, `live_metric`, `api_receipt` · live: https://kinline-eta.vercel.app

Every headline claim below names the surface it lives on, the tier a tester actually measured on that surface, and the proof a stranger can re-check. A claim with no valid proof is listed as UNPROVEN and says why - it is never rounded up.

## Headline claims (9: 7 proven · 2 unproven-disclosed · 0 blocked)

| ID | Claim | Surface | Measured tier | Proof kind | Proof | Status |
|---|---|---|---|---|---|---|
| vault-deployed | KinVault is deployed on QIE mainnet (1990); the explorer lists its source as verified with a partial match, and scripts/wire/bytecode-match.sh re-derives the match outside the immutables. | chain:qie-mainnet | n/a (non-route) | onchain_tx | https://mainnet.qie.digital/tx/0xc1b73418e090c5c3b64d3d38af1fcaf0ecf2504c6e42470840aa5e808ad269b4 (re-derive: cast receipt 0xc1b73418e090c5c3b64d3d38af1fcaf0ecf2504c6e42470840aa5e808ad269b4 status --rpc-url https://rpc5mainnet.qie.digital) | proven |
| rescue-fired | The first vault rescue: a caller with no role in the loan pressed Rescue and the vault repaid part of a QIELend loan (RepayBorrowBehalf code 0). Caller, borrower and backer are all TEAM wallets, so this is a test rescue, not a user. | chain:qie-mainnet | n/a (non-route) | onchain_tx | https://mainnet.qie.digital/tx/0xb78138a7ac3e76f5aab992fd51ef1b9bed77a57b4aa1f9c0b6e0e3054563e86a (re-derive: cast receipt 0xb78138a7ac3e76f5aab992fd51ef1b9bed77a57b4aa1f9c0b6e0e3054563e86a status --rpc-url https://rpc5mainnet.qie.digital) | proven |
| cold-press | A wallet created minutes earlier, with no history, pressed Rescue through the live site and the vault repaid part of a QIELend loan (health 1.18 to 1.4999, repaid 0.03794 QUSDC, tip 0.001897). The presser (CALLER-COLD, gas from our deployer), the borrower and the backer are all TEAM wallets. | chain:qie-mainnet | n/a (non-route) | onchain_tx | https://mainnet.qie.digital/tx/0x74b6df651a01fdd100a133f2bed94a32e1b4625c42d3cd7bd4ac2cc8a209cbe9 (re-derive: cast receipt 0x74b6df651a01fdd100a133f2bed94a32e1b4625c42d3cd7bd4ac2cc8a209cbe9 status --rpc-url https://rpc5mainnet.qie.digital) | proven |
| third-party-rescue | The vault repaid part of a real QIELend loan held by an address that is not ours (0x8cda928514d6f03a2f3b6d0c592bd45c92218300), lifting its guarded health from about 1.125 to 1.50 (repaid 0.014924 QUSDC, tip 0.000746). The backer and the presser are TEAM wallets; the borrower never asked for help and is not counted as a user. | chain:qie-mainnet | n/a (non-route) | onchain_tx | https://mainnet.qie.digital/tx/0xeb8028a0951c7ed55035c0d4198bef3662f95c7b9b956b332e4cd45a3cc9f2d5 (re-derive: cast receipt 0xeb8028a0951c7ed55035c0d4198bef3662f95c7b9b956b332e4cd45a3cc9f2d5 status --rpc-url https://rpc5mainnet.qie.digital) | proven |
| full-repay | The borrower repaid the loan in full after the rescue (TEAM wallet). | chain:qie-mainnet | n/a (non-route) | onchain_tx | https://mainnet.qie.digital/tx/0xdcb5160db3d8c1e5b5388c8028cd781030e7208ea5d9f182416020218d04a85a (re-derive: cast receipt 0xdcb5160db3d8c1e5b5388c8028cd781030e7208ea5d9f182416020218d04a85a status --rpc-url https://rpc5mainnet.qie.digital) | proven |
| pledge-released | The unused pledge was released back to the backer after repay (TEAM wallets). | chain:qie-mainnet | n/a (non-route) | onchain_tx | https://mainnet.qie.digital/tx/0x250c4af53af8e4d9c75f06630f0bf01a3359f2843f62e83cfedd77e3ef697ad4 (re-derive: cast receipt 0x250c4af53af8e4d9c75f06630f0bf01a3359f2843f62e83cfedd77e3ef697ad4 status --rpc-url https://rpc5mainnet.qie.digital) | proven |
| probe-third-party-repay | A third party repaid a QIELend loan on behalf of the borrower before Kinline existed (our Phase-0 probe; this is the call the vault reuses). | chain:qie-mainnet | n/a (non-route) | onchain_tx | https://mainnet.qie.digital/tx/0x80a5c88728850eca7c029d09e414d8b8e49251bbaa4e205590b5b3a1db3cdd49 (re-derive: cast receipt 0x80a5c88728850eca7c029d09e414d8b8e49251bbaa4e205590b5b3a1db3cdd49 status --rpc-url https://rpc5mainnet.qie.digital) | proven |
| refusals | A second press is refused (Cooldown, then Healthy). | chain:qie-mainnet | n/a (non-route) |  | - (limitation: Refusals are reverted read-only calls, so there is no transaction to cite. The calls and their revert data are recorded in evidence/proof-txs.json (refusal-cooldown block 12262356, refusal-healthy block 12263437). The public RPC serves archive state, so both re-derive on demand at those blocks (rechecked 2026-11-30: Cooldown() 0xb0782df7, then Healthy(1499994057381920178) 0xe2c7262c).) (re-derive: cast call 0xedf560be4cd840f4cf1b31f980567e9ee9d67873 "rescue(address)" 0x85dc8944ED69055938B61a5b6478045Dffca47dF --from 0x6e0956A15994e964B558505820E433F3bda89363 --block 12262356 --rpc-url https://rpc5mainnet.qie.digital (then --block 12263437)) | UNPROVEN (disclosed) |
| no-liquidations | No LiquidateBorrow event has ever fired on QIELend; Kinline has not prevented a liquidation. | chain:qie-mainnet | n/a (non-route) |  | - (limitation: An absence of events is not provable by one transaction. The count (0) is recomputed from Blockscout logs by pnpm verify-claims at a pinned block and is in evidence/claims.json.) (re-derive: pnpm verify-claims) | UNPROVEN (disclosed) |

## Supporting claims (not headline)

- feed-stale [VERIFIED]: PriceDisagree has never fired. For most of the build the QIE/USD feed was more than a day old (145,629 s at block 12,273,044, the committed evidence/claims.json snapshot) and the guard accepted it only because the QIEDEX pool corroborated it; a recompute at block 12,292,043 (submission/claims-recompute-block-12292043.json) reads the feed fresh again at 15,590 s, 412 bps from the pool.

## Explicitly NOT claimed

- demand: Kinline has real external users (the one non-TEAM address in the live census is the borrower our pledge rescued; it took no action itself). - not asserted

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
