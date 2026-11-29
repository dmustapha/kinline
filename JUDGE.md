# JUDGE.md: a two-minute proof path

Every claim below has one command you can paste. Nothing needs a key or a wallet; every command only reads QIE mainnet (chain 1990). `last-verified` is the UTC time we ran that exact command, with the chain block we saw. `PENDING-DEPLOY` means the command cannot run yet because KinVault is not on mainnet; it is never filled in with a guess.

Set these once:

```bash
export R=https://rpc5mainnet.qie.digital
export KIN_VAULT=PENDING-DEPLOY   # fill at Task 1.8: the KinVault address from the deploy transaction
```

Honesty first: the TEAM wallets (deployer, demo borrowers, backers, caller, drip, keeper) are ours and are labelled TEAM on the census page. Kinline has no outside users yet (demand is D0). No liquidation has ever fired on QIELend. We do not claim to have saved or prevented a loan.

| # | Claim | Command | Expect | last-verified |
|---|-------|---------|--------|---------------|
| 1 | The headline numbers recompute from chain (16 borrowers ever (14 external, plus our own TEAM-A and TEAM-B), 5 with live debt, 0 liquidations, 50 repays of which 2 are third-party (both ours: our Phase 0 probe and the vault's rescue), as of block 12263517; before our activity the chain showed 14 borrowers, 47 repays and 1 third-party repay, so the rise is our TEAM wallets, not market growth; plus feed age, pool price) | `pnpm verify-claims` | a line per claim including `repays-third-party 2 events`; it rewrites `evidence/claims.json` with the block it read | 2026-11-29T14:09:29Z, block 12259371 |
| 2 | Both repays-for-someone-else on QIELend are ours (the Phase 0 TEAM probe and the vault's own rescue of TEAM-A, not customers) | `cast receipt 0x80a5c88728850eca7c029d09e414d8b8e49251bbaa4e205590b5b3a1db3cdd49 --rpc-url $R` | `status 1 (success)`, `to` = qQUSDC `0x3EcD3b3f...E542`, `from` = our deployer `0xc4Bd90e6...034D`; the logs hold a `RepayBorrow` whose payer is not the borrower. Explorer: https://mainnet.qie.digital/tx/0x80a5c88728850eca7c029d09e414d8b8e49251bbaa4e205590b5b3a1db3cdd49 | 2026-11-29T14:10:05Z, block 12259381 |
| 3 | No liquidation has ever happened on QIELend | `curl -s "https://mainnet.qie.digital/api?module=logs&action=getLogs&fromBlock=0&toBlock=latest&address=0x3EcD3b3fa22Cc251301BA78F4Ba014f78B6FE542&topic0=0x298637f684da70674f26509b10f07ec2fbc77a335ab1e7d6215a4b2484d8bb52"` | `{"message":"No logs found","result":[],"status":"0"}` (the topic is `LiquidateBorrow`; `cast sig-event "LiquidateBorrow(address,address,uint256,address,uint256)"` prints it). We ran it with `toBlock=12259381`; `latest` is the same query for today. | 2026-11-29T14:10:17Z, block 12259381 (toBlock pinned) |
| 4 | The price behind every loan is about a day old | `cast call 0x3Bc617cF3A4Bb77003e4c556B87b13D556903D17 "latestRoundData()(uint80,int256,uint256,uint256,uint80)" --rpc-url $R` then compare the 4th value (`updatedAt`) with `date +%s` | `updatedAt` 1795865240 against now 1795961428 is 96188 seconds (about 26.7 hours); price 16965346 at 8 decimals ($0.1697). The value only changes when the feed updates, so re-read it. | 2026-11-29T14:10:17Z, block 12259381 |
| 5 | A mined transaction can be a failed borrow, and the Wallet MCP says success anyway (status-truth beat) | `cast receipt 0x732ed09973811f9bb0a0bb07dcb47f263f5f358443e2377192a049b1ad1e32ea --rpc-url $R --json \| grep -o 0x45b96fe442` | prints `0x45b96fe442`, the QIELend `Failure` event topic; the receipt itself says `status 1 (success)` and the Failure data decodes to error 3, info 14, detail 4. Explorer: https://mainnet.qie.digital/tx/0x732ed09973811f9bb0a0bb07dcb47f263f5f358443e2377192a049b1ad1e32ea | 2026-11-29T14:10:05Z, block 12259381 |
| 6 | The census recomputes with one curl and counts TEAM wallets as TEAM | `curl -s <LIVE_URL>/api/census.json \| jq .headline` | a headline sentence; `external` is empty until a real outsider acts. Run just now against our own production build (`next start` on localhost:3411), which reads chain live; the hosted URL is not published yet. | local production build 2026-11-29T14:10:40Z, block 12259390; hosted `<LIVE_URL>`: PENDING-DEPLOY |
| 7 | KinVault is on mainnet with code and a verified source | `cast code $KIN_VAULT --rpc-url $R \| wc -c` and open https://mainnet.qie.digital/address/$KIN_VAULT | non-empty runtime code and a "Contract Source Code Verified" badge | PENDING-DEPLOY |
| 8 | The vault has no function that can send a pledge anywhere else | `cd contracts && forge inspect KinVault methodIdentifiers` | exactly the interface in PRD section 4, no owner, no admin, no destination argument | PENDING-DEPLOY (checked against the final contract when it is deployed) |
| 9 | A stranger can ask the vault what a rescue would do, and why it would be refused | `cast call $KIN_VAULT "previewRescue(address)(uint256,uint256,uint256,uint256,bool)" <BORROWER> --rpc-url $R` | `hf, debt, repaid, tip, allowed`; `allowed` is true only on an active pledge below the 1.25 trigger and past the cooldown | PENDING-DEPLOY |
| 10 | A rescue happened and was called by a TEAM wallet, on the explorer | open https://mainnet.qie.digital/address/$KIN_VAULT?tab=logs | a `Rescued` event next to a QIELend `RepayBorrowBehalf`, no `Failure` event. The caller is our labelled TEAM-CALLER wallet unless an outside wallet pressed; the census says which. | PENDING-DEPLOY |

How to read row 10 fairly: the loan, the pledge and the caller in the recorded rescue are all our own TEAM wallets. It proves that the same `rescue` call any stranger can make works against real QIELend, not that anyone outside has used it.

Pages that show the same facts: `/proof` (recompute commands), `/census` (TEAM table and the recompute button), `/status-truth` (row 5), `/demo` (presenter run). Limits and proposals: `LIMITATIONS.md`, `PROPOSALS.md`.

Explorer badge note: the explorer lists KinVault as a partial match. To check the source is the deployed code yourself: `bash scripts/wire/bytecode-match.sh` (needs solc 0.8.24, cast, jq, python3) prints MATCH-OUTSIDE-IMMUTABLES.
