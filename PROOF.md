# PROOF - what is real, and how to check it

project_type: `onchain` · proof kinds accepted for this project: `onchain_tx`, `live_metric`, `api_receipt`

Every headline claim below names the surface it lives on, the tier a tester actually measured on that surface, and the proof a stranger can re-check. A claim with no valid proof is listed as UNPROVEN and says why - it is never rounded up.

## Headline claims (7: 5 proven · 2 unproven-disclosed · 0 blocked)

| ID | Claim | Surface | Measured tier | Proof kind | Proof | Status |
|---|---|---|---|---|---|---|
| vault-deployed | KinVault is deployed and source-verified on QIE mainnet (1990). | chain:qie-mainnet | n/a (non-route) | onchain_tx | https://mainnet.qie.digital/tx/0xc1b73418e090c5c3b64d3d38af1fcaf0ecf2504c6e42470840aa5e808ad269b4 (re-derive: cast receipt 0xc1b73418e090c5c3b64d3d38af1fcaf0ecf2504c6e42470840aa5e808ad269b4 status --rpc-url https://rpc5mainnet.qie.digital) | proven |
| rescue-fired | A caller with no relationship to the loan pressed Rescue and the vault repaid part of a QIELend loan (RepayBorrowBehalf code 0). Caller, borrower and backer are all TEAM wallets, so this is one test rescue, not a user. | chain:qie-mainnet | n/a (non-route) | onchain_tx | https://mainnet.qie.digital/tx/0xb78138a7ac3e76f5aab992fd51ef1b9bed77a57b4aa1f9c0b6e0e3054563e86a (re-derive: cast receipt 0xb78138a7ac3e76f5aab992fd51ef1b9bed77a57b4aa1f9c0b6e0e3054563e86a status --rpc-url https://rpc5mainnet.qie.digital) | proven |
| full-repay | The borrower repaid the loan in full after the rescue (TEAM wallet). | chain:qie-mainnet | n/a (non-route) | onchain_tx | https://mainnet.qie.digital/tx/0xdcb5160db3d8c1e5b5388c8028cd781030e7208ea5d9f182416020218d04a85a (re-derive: cast receipt 0xdcb5160db3d8c1e5b5388c8028cd781030e7208ea5d9f182416020218d04a85a status --rpc-url https://rpc5mainnet.qie.digital) | proven |
| pledge-released | The unused pledge was released back to the backer after repay (TEAM wallets). | chain:qie-mainnet | n/a (non-route) | onchain_tx | https://mainnet.qie.digital/tx/0x250c4af53af8e4d9c75f06630f0bf01a3359f2843f62e83cfedd77e3ef697ad4 (re-derive: cast receipt 0x250c4af53af8e4d9c75f06630f0bf01a3359f2843f62e83cfedd77e3ef697ad4 status --rpc-url https://rpc5mainnet.qie.digital) | proven |
| probe-third-party-repay | A third party repaid a QIELend loan on behalf of the borrower before Kinline existed (our Phase-0 probe; this is the call the vault reuses). | chain:qie-mainnet | n/a (non-route) | onchain_tx | https://mainnet.qie.digital/tx/0x80a5c88728850eca7c029d09e414d8b8e49251bbaa4e205590b5b3a1db3cdd49 (re-derive: cast receipt 0x80a5c88728850eca7c029d09e414d8b8e49251bbaa4e205590b5b3a1db3cdd49 status --rpc-url https://rpc5mainnet.qie.digital) | proven |
| refusals | A second press is refused (Cooldown, then Healthy). | chain:qie-mainnet | n/a (non-route) |  | - (limitation: Refusals are reverted read-only calls, so there is no transaction to cite. The calls and their revert data are recorded in evidence/proof-txs.json (refusal-cooldown block 12262356, refusal-healthy block 12263437) and the Healthy revert depends on the position as it stood then; it is not re-derivable on demand.) (re-derive: cast call with --block &lt;n&gt; on an archive node; not guaranteed on the public RPC) | UNPROVEN (disclosed) |
| no-liquidations | No LiquidateBorrow event has ever fired on QIELend; Kinline has not prevented a liquidation. | chain:qie-mainnet | n/a (non-route) |  | - (limitation: An absence of events is not provable by one transaction. The count (0) is recomputed from Blockscout logs by pnpm verify-claims at a pinned block and is in evidence/claims.json.) (re-derive: pnpm verify-claims) | UNPROVEN (disclosed) |

## Supporting claims (not headline)

- feed-stale [T3]: The QIE/USD feed is stale at the snapshot block; the guard accepts it only because the pool corroborates it, so PriceDisagree has never fired.

## Explicitly NOT claimed

- demand: Kinline has real external users. - not asserted

## Live surface universe (17 real-user routes)

| Surface | Measured tier | Mode |
|---|---|---|
| / | T3 | local-prod |
| /api/census | T2 | localhost |
| /api/claims | T2 | localhost |
| /api/dust | T4 | localhost |
| /api/health | T2 | localhost |
| /api/status-truth | T2 | localhost |
| /app | T2 | local-prod |
| /app/borrow | T3 | local-prod |
| /app/pledge | T3 | local-prod |
| /app/rescue | T3 | localhost |
| /census | T3 | local-prod |
| /demo | T3 | local-prod |
| /keeper | T3 | localhost |
| /proof | T3 | local-prod |
| /rescue/[borrower] | T3 | local-prod |
| /skin | T3 | localhost |
| /status-truth | T3 | local-prod |

_Tier ladder: T0 untouched · T1 liveness · T2 asserted · T3 exact-value/re-derivable · T4 adversarial. A headline needs its surface at T3-live or better._
