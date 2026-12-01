# Kinline proof: raw mainnet evidence

Everything below is on QIE mainnet (chain 1990) and can be re-read with a public RPC (`https://rpc5mainnet.qie.digital`) or the explorer (`https://mainnet.qie.digital`). Every wallet that touched Kinline is a TEAM wallet of ours, labelled in `team-wallets.json`. There are no external users and no demand is claimed. No liquidation has ever fired on QIELend, and Kinline has not prevented one.

## Contract

- KinVault: [0xedf560be4cd840f4cf1b31f980567e9ee9d67873](https://mainnet.qie.digital/address/0xedf560be4cd840f4cf1b31f980567e9ee9d67873), source verified on the explorer as a partial match (`is_verified` true, `is_fully_verified` false; `bash scripts/wire/bytecode-match.sh` re-derives the match outside the immutables), deployed at block 12261151 in [0xc1b73418e090c5c3b64d3d38af1fcaf0ecf2504c6e42470840aa5e808ad269b4](https://mainnet.qie.digital/tx/0xc1b73418e090c5c3b64d3d38af1fcaf0ecf2504c6e42470840aa5e808ad269b4).
- Deployer: 0xc4Bd90e6b3F7ba72579C708a5c2AA08b28ed034D (TEAM deployer).

## The real rescue

- [0xb78138a7ac3e76f5aab992fd51ef1b9bed77a57b4aa1f9c0b6e0e3054563e86a](https://mainnet.qie.digital/tx/0xb78138a7ac3e76f5aab992fd51ef1b9bed77a57b4aa1f9c0b6e0e3054563e86a), block 12262350. Caller TEAM CALLER (stranger role), borrower TEAM A. The receipt carries a KinVault `Rescued` event: repaid 45640 raw QUSDC units (0.04564 QUSDC), tip 2282 (0.002282), debt after 168276. It carries no QIELend `Failure` topic (receipt status 1 and RepayBorrowBehalf code 0).

## Refusals (read-only calls, no transaction)

- `refusal-cooldown` at block 12262356 (2026-11-29T17:10Z): cast call rescue(TEAM-A) --from TEAM-CALLER, 6 blocks after the rescue block 12262350. Output: `"revert data 0xb0782df7 = Cooldown()"`
- `refusal-healthy` at block 12263437 (2026-11-29T18:15:12Z): previewRescue(TEAM-A) and rescue(TEAM-A) --from TEAM-CALLER, 65 minutes after the rescue block. Output: `{"preview": {"hf": "1499994057381920178", "debt": 168276, "repaid": 0, "tip": 0, "allowed": false}, "rescueRevert": "0xe2c7262c00000000000000000000000000000000000000000000000014d10ca5db723db2 = Healthy(uint256) with hf 1499994057381920178"}`

## Dry run before the press (read-only)

- Block 12261417 (2026-11-29T16:13:10Z): `{"guardedPrice": {"price": "168275892595257713", "feedPrice": "169653460000000000", "poolPrice": "168275892595257713", "feedAge": 103545, "disagree": false}, "previewA": {"hf": "1179968679148259822", "debt": 213915, "repaid": 45640, "tip": 2282, "allowed": true}, "dryRescueA": {"repaid": 45640, "tip": 2282}, "borrowGuardianPaused": false}`. The feed was stale (age 103545 s); the guard accepted it only because the pool price corroborated it, so `PriceDisagree` has never fired.

## Every transaction, in recorded order

| # | Label | Block | Transaction |
|---|---|---|---|
| 1 | fund-TEAM_A | 12261246 | [0x13d8c4b9f4d6ec1428bec64f35d58d1711235a032dd872b9e50efcc79998fbe5](https://mainnet.qie.digital/tx/0x13d8c4b9f4d6ec1428bec64f35d58d1711235a032dd872b9e50efcc79998fbe5) |
| 2 | fund-TEAM_B | 12261248 | [0x4905e1b123d42671975b7192e48d096715134c490ef9c25845a209d755e62bd4](https://mainnet.qie.digital/tx/0x4905e1b123d42671975b7192e48d096715134c490ef9c25845a209d755e62bd4) |
| 3 | fund-TEAM_R1 | 12261250 | [0xe2cf7c368470b65063923c3560776bfc51171c3c9d44599f6a103969bf801189](https://mainnet.qie.digital/tx/0xe2cf7c368470b65063923c3560776bfc51171c3c9d44599f6a103969bf801189) |
| 4 | fund-TEAM_R2 | 12261252 | [0x82588874a4c90ffe9aa829735ea70dc9816a5653deb0f76e9a8998857970f882](https://mainnet.qie.digital/tx/0x82588874a4c90ffe9aa829735ea70dc9816a5653deb0f76e9a8998857970f882) |
| 5 | fund-TEAM_CALLER | 12261254 | [0x2b487a964838ec3edadc99b9b64563a999a98aeb8d1536a9c24f569454e006eb](https://mainnet.qie.digital/tx/0x2b487a964838ec3edadc99b9b64563a999a98aeb8d1536a9c24f569454e006eb) |
| 6 | seed-wrap | 12261269 | [0x2a0bc0aaf167c4af855f0b272f8ed869cadcf74e6c1c867aa1a250b388e4393d](https://mainnet.qie.digital/tx/0x2a0bc0aaf167c4af855f0b272f8ed869cadcf74e6c1c867aa1a250b388e4393d) |
| 7 | seed-approve | 12261270 | [0xf76faa3c456fd409c2a301d1224227312978912e1a3b9e7cb22b90946107aa29](https://mainnet.qie.digital/tx/0xf76faa3c456fd409c2a301d1224227312978912e1a3b9e7cb22b90946107aa29) |
| 8 | seed-supply | 12261272 | [0x456844124b65983272b9255d4eaf3c3c610d88387fc6780e47b4ff4147abb3aa](https://mainnet.qie.digital/tx/0x456844124b65983272b9255d4eaf3c3c610d88387fc6780e47b4ff4147abb3aa) |
| 9 | seed-enter | 12261274 | [0xddee804b304444d7976bda57567484b814c634734bcf7b4c78a95a4b76f76c95](https://mainnet.qie.digital/tx/0xddee804b304444d7976bda57567484b814c634734bcf7b4c78a95a4b76f76c95) |
| 10 | seed-borrow | 12261275 | [0x18fd4d6b5fddd8ab1761fb71c3ee994d44c3943f6b8bb2b1166f4b821f5b011d](https://mainnet.qie.digital/tx/0x18fd4d6b5fddd8ab1761fb71c3ee994d44c3943f6b8bb2b1166f4b821f5b011d) |
| 11 | r1-funded-qusdc | 12261286 | [0xe87cb7bb80271d032e87a17bdaad1f076dffdaef078c53ee33014b2a69a90db8](https://mainnet.qie.digital/tx/0xe87cb7bb80271d032e87a17bdaad1f076dffdaef078c53ee33014b2a69a90db8) |
| 12 | pledge-qusdc | 12261290 | [0x27b02b8cbe96c257c95e1ae3a9e4d55e44c4f780eacbc92f835e145a4de3b9d7](https://mainnet.qie.digital/tx/0x27b02b8cbe96c257c95e1ae3a9e4d55e44c4f780eacbc92f835e145a4de3b9d7) |
| 13 | activate | 12261293 | [0xba4656702fe79f776947f68204aac2565a29a85e491779c7e539953aaf53e4c0](https://mainnet.qie.digital/tx/0xba4656702fe79f776947f68204aac2565a29a85e491779c7e539953aaf53e4c0) |
| 14 | b-borrow | 12261308 | [0x1eeb84f73b7f4a0c4cc8bcb2def8139cd51b440c710ec056e106861513e57e2f](https://mainnet.qie.digital/tx/0x1eeb84f73b7f4a0c4cc8bcb2def8139cd51b440c710ec056e106861513e57e2f) |
| 15 | pledge-qie | 12261313 | [0x4a160d61e61186bbbe52810627d0f7d3ba5075d2a3589908488c8c081aaed434](https://mainnet.qie.digital/tx/0x4a160d61e61186bbbe52810627d0f7d3ba5075d2a3589908488c8c081aaed434) |
| 16 | activate-b | 12261316 | [0xa9bd9bae88232d04eee3f9982def1eec23250a3473e35f799eb04667e94c336b](https://mainnet.qie.digital/tx/0xa9bd9bae88232d04eee3f9982def1eec23250a3473e35f799eb04667e94c336b) |
| 17 | rescue | 12262350 | [0xb78138a7ac3e76f5aab992fd51ef1b9bed77a57b4aa1f9c0b6e0e3054563e86a](https://mainnet.qie.digital/tx/0xb78138a7ac3e76f5aab992fd51ef1b9bed77a57b4aa1f9c0b6e0e3054563e86a) |
| 18 | b-swap-dust | 12262370 | [0xe348c84f456f775e4211f3644c72cdb7801844aaa653dff02d302e6983487bee](https://mainnet.qie.digital/tx/0xe348c84f456f775e4211f3644c72cdb7801844aaa653dff02d302e6983487bee) |
| 19 | b-approve | 12262372 | [0xeeb0a515a0b6293c604eceb068efa106e176e2d272b3c488ace17cb35c8562e7](https://mainnet.qie.digital/tx/0xeeb0a515a0b6293c604eceb068efa106e176e2d272b3c488ace17cb35c8562e7) |
| 20 | b-repay-full | 12262374 | [0x87a8f75b949b5060437844335edf7b4c8344dd4ed8804d5e46b00464759e59f7](https://mainnet.qie.digital/tx/0x87a8f75b949b5060437844335edf7b4c8344dd4ed8804d5e46b00464759e59f7) |
| 21 | release-b | 12262378 | [0xaa778abd822596e41d8f0b886b40aa01110a8edc43aaafbc828f5c9d8bac7047](https://mainnet.qie.digital/tx/0xaa778abd822596e41d8f0b886b40aa01110a8edc43aaafbc828f5c9d8bac7047) |
| 22 | a-swap-qusdc | 12263446 | [0xce3f17b8d24c2492fcb62295ad72e23f32b3c4dec861aa3af496215ae2ee1da4](https://mainnet.qie.digital/tx/0xce3f17b8d24c2492fcb62295ad72e23f32b3c4dec861aa3af496215ae2ee1da4) |
| 23 | a-approve | 12263448 | [0xdcdd1c1541ce44df08d470a47f058fc55861e3bb0b5330d325ae4c692b3f8bd3](https://mainnet.qie.digital/tx/0xdcdd1c1541ce44df08d470a47f058fc55861e3bb0b5330d325ae4c692b3f8bd3) |
| 24 | a-repay-full | 12263451 | [0xdcb5160db3d8c1e5b5388c8028cd781030e7208ea5d9f182416020218d04a85a](https://mainnet.qie.digital/tx/0xdcb5160db3d8c1e5b5388c8028cd781030e7208ea5d9f182416020218d04a85a) |
| 25 | release | 12263460 | [0x250c4af53af8e4d9c75f06630f0bf01a3359f2843f62e83cfedd77e3ef697ad4](https://mainnet.qie.digital/tx/0x250c4af53af8e4d9c75f06630f0bf01a3359f2843f62e83cfedd77e3ef697ad4) |
| 26 | a-redeem | 12263466 | [0x6c8eeaba707c30f20a7ceeada62ab11fc05d5290bea74aed700bf1cacef5b03f](https://mainnet.qie.digital/tx/0x6c8eeaba707c30f20a7ceeada62ab11fc05d5290bea74aed700bf1cacef5b03f) |
| 27 | a-unwrap | 12263468 | [0x1d58bcadf61c41cf587447d78c7568feeb33b6363f8d2077c9e71d4ed8d4ee87](https://mainnet.qie.digital/tx/0x1d58bcadf61c41cf587447d78c7568feeb33b6363f8d2077c9e71d4ed8d4ee87) |
| 28 | b-redeem | 12263474 | [0x488f2fb645dc45ec51c0a0de2da45b51047391f24c71d22fadc07f23d72f0fae](https://mainnet.qie.digital/tx/0x488f2fb645dc45ec51c0a0de2da45b51047391f24c71d22fadc07f23d72f0fae) |
| 29 | b-unwrap | 12263476 | [0x2750532a542bcfa8d2db8216785c41de0082c517ce6b1ff8d98f675a8930d5e9](https://mainnet.qie.digital/tx/0x2750532a542bcfa8d2db8216785c41de0082c517ce6b1ff8d98f675a8930d5e9) |

All 29 receipts read status 1 (`cast receipt <hash> status --rpc-url https://rpc5mainnet.qie.digital`). Funding rows: fund-TEAM_A, fund-TEAM_B, fund-TEAM_R1, fund-TEAM_R2, fund-TEAM_CALLER. Seed: seed-wrap, seed-approve, seed-supply, seed-enter, seed-borrow. Pledges and activation: r1-funded-qusdc, pledge-qusdc, activate, b-borrow, pledge-qie, activate-b. Press: rescue. Close: b-swap-dust, b-approve, b-repay-full, release-b, a-swap-qusdc, a-approve, a-repay-full, release, a-redeem, a-unwrap, b-redeem, b-unwrap.

## Standing record

- `records(TEAM A)` = (1, 1, 45640): one pledge, one rescue, 45640 raw QUSDC units repaid. `pledgeCap(TEAM A)` = 1500000. Recompute: `cast call 0xedf560be4cd840f4cf1b31f980567e9ee9d67873 "records(address)(uint32,uint32,uint128)" 0x85dc8944ED69055938B61a5b6478045Dffca47dF --rpc-url https://rpc5mainnet.qie.digital`.

## Market numbers (evidence/claims.json, recompute with `pnpm verify-claims`)

- distinct qQUSDC borrowers ever: 16 addresses
- addresses holding live qQUSDC debt: 5 addresses
- RepayBorrow events ever: 50 events
- RepayBorrow events where payer differs from borrower: 2 events
- LiquidateBorrow events ever: 0 events
- QIE/USD feed age: 111157 seconds
- feed to pool gap: 81 bps

The two third-party repays are our Phase-0 probe ([0x80a5c887...](https://mainnet.qie.digital/tx/0x80a5c88728850eca7c029d09e414d8b8e49251bbaa4e205590b5b3a1db3cdd49)) and the vault's rescue above. These are market counts, not Kinline users.

## TEAM wallets

- TEAM deployer: [0xc4Bd90e6b3F7ba72579C708a5c2AA08b28ed034D](https://mainnet.qie.digital/address/0xc4Bd90e6b3F7ba72579C708a5c2AA08b28ed034D)
- TEAM BORROWER-NEAR-LINE: [0x85dc8944ED69055938B61a5b6478045Dffca47dF](https://mainnet.qie.digital/address/0x85dc8944ED69055938B61a5b6478045Dffca47dF), funded in [0x13d8c4b9f4d6ec1428bec64f35d58d1711235a032dd872b9e50efcc79998fbe5](https://mainnet.qie.digital/tx/0x13d8c4b9f4d6ec1428bec64f35d58d1711235a032dd872b9e50efcc79998fbe5)
- TEAM BORROWER-LIVE: [0x0B2f4555166814c6480C58B15422cE65CB564852](https://mainnet.qie.digital/address/0x0B2f4555166814c6480C58B15422cE65CB564852), funded in [0x4905e1b123d42671975b7192e48d096715134c490ef9c25845a209d755e62bd4](https://mainnet.qie.digital/tx/0x4905e1b123d42671975b7192e48d096715134c490ef9c25845a209d755e62bd4)
- TEAM RELATIVE-QUSDC: [0x981f7De16Bee1F6297fa36d751f62D455D599190](https://mainnet.qie.digital/address/0x981f7De16Bee1F6297fa36d751f62D455D599190), funded in [0xe2cf7c368470b65063923c3560776bfc51171c3c9d44599f6a103969bf801189](https://mainnet.qie.digital/tx/0xe2cf7c368470b65063923c3560776bfc51171c3c9d44599f6a103969bf801189)
- TEAM RELATIVE-QIE: [0x61bB0A6C8818362d9Fe52d5A4bf54e8aC1C20F09](https://mainnet.qie.digital/address/0x61bB0A6C8818362d9Fe52d5A4bf54e8aC1C20F09), funded in [0x82588874a4c90ffe9aa829735ea70dc9816a5653deb0f76e9a8998857970f882](https://mainnet.qie.digital/tx/0x82588874a4c90ffe9aa829735ea70dc9816a5653deb0f76e9a8998857970f882)
- TEAM CALLER: [0x6e0956A15994e964B558505820E433F3bda89363](https://mainnet.qie.digital/address/0x6e0956A15994e964B558505820E433F3bda89363), funded in [0x2b487a964838ec3edadc99b9b64563a999a98aeb8d1536a9c24f569454e006eb](https://mainnet.qie.digital/tx/0x2b487a964838ec3edadc99b9b64563a999a98aeb8d1536a9c24f569454e006eb)
- TEAM KEEPER: [0xA3f88EE4ea78024104299b05E06F584212514B13](https://mainnet.qie.digital/address/0xA3f88EE4ea78024104299b05E06F584212514B13)
- TEAM DUST-DRIP: [0x38221eADf75924cb3Efc15fd5e7d8E575A27961d](https://mainnet.qie.digital/address/0x38221eADf75924cb3Efc15fd5e7d8E575A27961d)

## Census

- Block 12263578: 4 addresses have used Kinline so far: 4 are our own team wallets, 0 were funded by us, and 0 are external. On QIELend as a whole, 5 addresses hold a loan right now and 16 have ever borrowed (these are the market, not Kinline users). EXTERNAL_COUNT 0, PASS team-disjoint (`pnpm census -- --assert-team-disjoint`). Rescues read from the vault: 1, releases: 2.

## Limitations

- Refusals are reverted calls, so they have no transaction and are recorded with block and revert data; the Healthy refusal depends on the position as it stood then.
- The keeper is unarmed and presses nothing; anyone can press Rescue.
- Not audited, not insured. The price guard reads spot prices, not a time-weighted average.
- A pledge is a gift once a rescue fires; it earns nothing.

## Addendum, 2026-11-30 (read back from chain at block 12,292,043)

Everything above was recorded through Nov 29. These rescues came later. Each receipt carries a KinVault `Rescued` event beside QIELend's `RepayBorrow`, and none carries a QIELend `Failure` topic (`cast receipt <tx> --json --rpc-url https://rpc5mainnet.qie.digital | grep -c 0x45b96fe442` prints 0).

- Cold-wallet press on the live site, TEAM loan: [0x74b6df651a01fdd100a133f2bed94a32e1b4625c42d3cd7bd4ac2cc8a209cbe9](https://mainnet.qie.digital/tx/0x74b6df651a01fdd100a133f2bed94a32e1b4625c42d3cd7bd4ac2cc8a209cbe9), block 12289931, caller TEAM CALLER-COLD `0x1C4Be73B603f5060e5Aa0c1e84Accc11D427c726` (gas funded by our deployer in `0xee61366307f1a5633906cb0cfebc407598a0ba17e92fb20a14c6a03bb6b67477`), repaid 37940, tip 1897, debtAfter 139893 (QUSDC, 6 decimals).
- Rescue of a real third-party QIELend loan: [0xeb8028a0951c7ed55035c0d4198bef3662f95c7b9b956b332e4cd45a3cc9f2d5](https://mainnet.qie.digital/tx/0xeb8028a0951c7ed55035c0d4198bef3662f95c7b9b956b332e4cd45a3cc9f2d5), block 12291186, borrower `0x8cda928514d6f03a2f3b6d0c592bd45c92218300` (not ours, took no action), backer TEAM BORROWER-NEAR-LINE (pledge `0x28a1b2906a1eeb9faf190eaab9c98686ba44e611854f2cc471f4d5d4139759fb`), caller TEAM CALLER-COLD, repaid 14924, tip 746, debtAfter 44776.
- Fourth rescue, re-armed TEAM loan: [0xeef4ec81684f366de102916c18f88f4e0dbd9a8a697c2d583eed5680a64e666d](https://mainnet.qie.digital/tx/0xeef4ec81684f366de102916c18f88f4e0dbd9a8a697c2d583eed5680a64e666d), block 12291881, caller TEAM CALLER-COLD, repaid 37913, tip 1895, debtAfter 139882.
- Second press refused: `cast call 0xedf560be4cd840f4cf1b31f980567e9ee9d67873 "rescue(address)" 0x8cda928514d6f03a2f3b6d0c592bd45c92218300 --from 0x6e0956A15994e964B558505820E433F3bda89363 --rpc-url https://rpc5mainnet.qie.digital` reverted `Cooldown()` (`0xb0782df7`) at block 12,292,043.
- Market numbers at block 12,292,043 (`pnpm verify-claims`): 16 borrowers ever, 6 live, 53 repays, 5 third-party repays (all 5 ours: the probe and the vault's 4 rescues), 0 liquidations; QIE/USD feed age 15,590 s.
- Live census at block 12,292,102: "5 addresses have used Kinline so far: 4 are our own team wallets, 0 were funded by us, and 1 are external". The one external address is the rescued third-party borrower. It is a pledged borrower in the vault's logs, not a user who acted. Since Dec 1 the census words this as "5 addresses appear in Kinline so far: 4 are our own team wallets, 0 were funded by us, and 1 is outside. Outside addresses that acted: 0. Outside borrowers rescued: 1."
