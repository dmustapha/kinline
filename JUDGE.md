# JUDGE.md: a two-minute proof path

Every claim below has one command you can paste. Nothing needs a key or a wallet; every command only reads QIE mainnet (chain 1990). `last-verified` is the UTC time we ran that exact command, with the chain block we saw. The live app is https://kinline-eta.vercel.app.

Set these once:

```bash
export R=https://rpc5mainnet.qie.digital
export KIN_VAULT=0xedf560be4cd840f4cf1b31f980567e9ee9d67873   # KinVault, deployed in block 12261151 (deployments/mainnet.json)
```

Honesty first: the TEAM wallets (deployer, demo borrowers, backers, both callers including the Nov 30 cold wallet, drip, keeper) are ours and are labelled TEAM on the census page. Kinline has no outside users yet (demand is D0). On Nov 30 a TEAM pledge rescued one real QIELend borrower that is not ours (`0x8cda928514d6f03a2f3b6d0c592bd45c92218300`); it took no action, and the census lists it as its one external address. No liquidation has ever fired on QIELend. We do not claim to have saved or prevented a loan.

## The quickest path (five checks, about two minutes)

1. Open the live app at https://kinline-eta.vercel.app and read the TEAM banner: every backer and presser so far is ours.
2. Run row 7 below to see the vault's code on mainnet, then open the deploy tx on the explorer.
3. Open the rescue of a real third-party loan https://mainnet.qie.digital/tx/0xeb8028a0951c7ed55035c0d4198bef3662f95c7b9b956b332e4cd45a3cc9f2d5 and find `Rescued` next to QIELend's `RepayBorrow` for borrower `0x8cda...8300` (row 10 has the first, all-TEAM rescue).
4. Run row 8 to confirm the vault has no function that can send a pledge anywhere else.
5. Run row 6 to recompute the census: `external` holds only the rescued third-party borrower, and every backer is TEAM.

## Core files

- `contracts/src/KinVault.sol`: the vault, all five layers; `rescue` is the function to read (deployed and verified, immutable).
- `adapters/qie/chain.ts`: every QIE address the app and the keeper use (QIELend, QIEDEX, oracle, QUSDC) in one place.
- `web/lib/vault.ts`: how the pages read the vault and dry-run a press before a button lights.

## All ten claims

Update 2026-11-30 (block 12,292,043): `pnpm verify-claims` now prints 16 borrowers ever, 6 with live debt, 53 repays of which 5 are third-party (all 5 ours: the Phase 0 probe and the vault's 4 rescues, one of them on the real third-party loan above), 0 liquidations, and a feed age of 15,590 s (the feed updated at about 18:40 UTC on Nov 30). The census in row 6 now reads "5 addresses have used Kinline so far: 4 are our own team wallets, 0 were funded by us, and 1 are external", and that one is the rescued borrower, not a user. Since Dec 1 the census words this as "5 addresses appear in Kinline so far: 4 are our own team wallets, 0 were funded by us, and 1 is outside. Outside addresses that acted: 0. Outside borrowers rescued: 1." Rows 1, 2, 4 and 6 below keep the values we read at their `last-verified` block.

| # | Claim | Command | Expect | last-verified |
|---|-------|---------|--------|---------------|
| 1 | The headline numbers recompute from chain (16 borrowers ever (14 external, plus our own TEAM-A and TEAM-B), 5 with live debt, 0 liquidations, 50 repays of which 2 are third-party (both ours: our Phase 0 probe and the vault's rescue), as of block 12263517; before our activity the chain showed 14 borrowers, 47 repays and 1 third-party repay, so the rise is our TEAM wallets, not market growth; plus feed age, pool price) | `pnpm verify-claims` | a line per claim including `repays-third-party 2 events`; it rewrites `evidence/claims.json` with the block it read | 2026-11-30T03:54:29Z, block 12273044 (same values; earlier 2026-11-29T21:00:08Z, block 12266169; a raw-RPC eth_getLogs recompute at block 12266673 agrees: 16 ever, 5 live, 50 repays, 2 third-party, 0 liquidations) |
| 2 | Both repays-for-someone-else on QIELend are ours (the Phase 0 TEAM probe and the vault's own rescue of TEAM-A, not customers) | `cast receipt 0x80a5c88728850eca7c029d09e414d8b8e49251bbaa4e205590b5b3a1db3cdd49 --rpc-url $R` | `status 1 (success)`, `to` = qQUSDC `0x3EcD3b3f...E542`, `from` = our deployer `0xc4Bd90e6...034D`; the logs hold a `RepayBorrow` whose payer is not the borrower. Explorer: https://mainnet.qie.digital/tx/0x80a5c88728850eca7c029d09e414d8b8e49251bbaa4e205590b5b3a1db3cdd49 | 2026-11-29T14:10:05Z, block 12259381 |
| 3 | No liquidation has ever happened on QIELend | `curl -s "https://mainnet.qie.digital/api?module=logs&action=getLogs&fromBlock=0&toBlock=latest&address=0x3EcD3b3fa22Cc251301BA78F4Ba014f78B6FE542&topic0=0x298637f684da70674f26509b10f07ec2fbc77a335ab1e7d6215a4b2484d8bb52"` | `{"message":"No logs found","result":[],"status":"0"}` (the topic is `LiquidateBorrow`; `cast sig-event "LiquidateBorrow(address,address,uint256,address,uint256)"` prints it). We ran it with `toBlock=12259381`; `latest` is the same query for today. | 2026-11-29T14:10:17Z, block 12259381 (toBlock pinned) |
| 4 | The price behind every loan is about a day old | `cast call 0x3Bc617cF3A4Bb77003e4c556B87b13D556903D17 "latestRoundData()(uint80,int256,uint256,uint256,uint80)" --rpc-url $R` then compare the 4th value (`updatedAt`) with `date +%s` | `updatedAt` 1795865240 against the block time 1796018587 is 153347 seconds (about 42.6 hours, and growing until the feed updates); price 16965346 at 8 decimals ($0.1697). The value only changes when the feed updates, so re-read it. | 2026-11-30T06:03:12Z, block 12275179 (first read 2026-11-29T14:10:17Z, block 12259381, 26.7 hours then) |
| 5 | A mined transaction can be a failed borrow, and the Wallet MCP says success anyway (status-truth beat) | `cast receipt 0x732ed09973811f9bb0a0bb07dcb47f263f5f358443e2377192a049b1ad1e32ea --rpc-url $R --json \| grep -o 0x45b96fe442` | prints `0x45b96fe442`, the QIELend `Failure` event topic; the receipt itself says `status 1 (success)` and the Failure data decodes to error 3, info 14, detail 4. Explorer: https://mainnet.qie.digital/tx/0x732ed09973811f9bb0a0bb07dcb47f263f5f358443e2377192a049b1ad1e32ea | 2026-11-29T14:10:05Z, block 12259381 |
| 6 | The census recomputes with one curl and counts TEAM wallets as TEAM | `curl -s https://kinline-eta.vercel.app/api/census.json \| jq '{headline, external}'` | a headline sentence starting "4 addresses have used Kinline so far: 4 are our own team wallets, 0 were funded by us, and 0 are external"; `external` stays an empty list until a real outsider acts. The route reads chain live on every request. | hosted URL 2026-11-30, block 12272916 (first read 2026-11-29T14:10:40Z on a local production build, block 12259390) |
| 7 | KinVault is on mainnet with code and a verified source | `cast code $KIN_VAULT --rpc-url $R \| wc -c` and open https://mainnet.qie.digital/address/$KIN_VAULT | non-empty runtime code (21693 characters of hex, 10845 bytes) and a "Contract Source Code Verified" badge; the explorer API says `is_verified true`, `is_fully_verified false` (a partial match, see the note below) | 2026-11-29T21:05:00Z, block 12266173 |
| 8 | The vault has no function that can send a pledge anywhere else | `cd contracts && forge inspect KinVault methodIdentifiers` | 34 methods: pledge, activate, rescue, release, refund, declinePending, previewRescue, health and read-only parameters; no owner, admin, set, upgrade, withdraw or sweep method (`grep -ciE 'owner|admin|set[A-Z]|upgrade|withdraw|sweep'` prints 0) and every address argument is a borrower key (the loan acted on), never a payee: funds only go to QIELend, the stored backer, or the caller's tip | 2026-11-29T21:05:00Z, block 12266173 |
| 9 | A stranger can ask the vault what a rescue would do, and why it would be refused | `cast call $KIN_VAULT "previewRescue(address)(uint256,uint256,uint256,uint256,bool)" <BORROWER> --rpc-url $R` | `hf, debt, repaid, tip, allowed`; `allowed` is true only on an active pledge below the 1.25 trigger and past the cooldown. Today both TEAM positions are released, so TEAM-A (0x85dc...47dF) prints hf 2^256-1, debt 0, repaid 0, tip 0, allowed false, and a stranger `eth_call` of `rescue` reverts `NotActive()` (0x80cb55e2) | 2026-11-29T21:05:00Z, block 12266173 |
| 10 | A rescue happened and was called by a TEAM wallet, on the explorer | open https://mainnet.qie.digital/address/$KIN_VAULT?tab=logs | a `Rescued` event next to a QIELend `RepayBorrow` log, no `Failure` event. Transaction 0xb78138a7ac3e76f5aab992fd51ef1b9bed77a57b4aa1f9c0b6e0e3054563e86a (block 12262350, status 1) holds both and zero `Failure` topics; the caller is our labelled TEAM-CALLER wallet (0x6e09...9363), repaid 0.04564 QUSDC, tip 0.002282. | 2026-11-29T21:05:00Z, block 12266173 |

How to read row 10 fairly: the loan, the pledge and the caller in the recorded rescue are all our own TEAM wallets. It proves that the same `rescue` call any stranger can make works against real QIELend, not that anyone outside has used it.

Pages that show the same facts: `/proof` (recompute commands), `/census` (TEAM table and the recompute button), `/status-truth` (row 5), `/demo` (presenter run). Limits and proposals: `LIMITATIONS.md`, `PROPOSALS.md`.

Explorer badge note: the explorer lists KinVault as a partial match. To check the source is the deployed code yourself: `bash scripts/wire/bytecode-match.sh` (needs solc 0.8.24, cast, jq, python3) prints MATCH-OUTSIDE-IMMUTABLES.
