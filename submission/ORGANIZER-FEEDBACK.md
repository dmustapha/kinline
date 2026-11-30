# Organizer Feedback: Kinline on QIE

_Built during QIE Hackathon 3.0 (Mainnet Edition), Nov 29 to 30, 2026. Field notes from actually shipping a QIELend integration on QIE mainnet, sent in the spirit of making it better._

_The build reports cited as evidence (`WIRE-REPORT.md`, `LIVETEST-REPORT.md`, `BUILD-REPORT.md`, `INTERROGATE-REPORT.md` and our run notes) are local build records kept out of the public repo; we are happy to share them on request. `FRICTION.md` pins each trap to a line in them._

## What Worked Well
- QIELend's `repayBorrowBehalf` works exactly like Compound V2 for a third-party payer: our probe repaid someone else's loan with code 0 at about 138k gas, and the vault built on it has now done 4 rescues on mainnet, one of them on a real borrower's loan.
- The public RPC (`rpc5mainnet.qie.digital`) serves archive state, so a judge can re-derive a reverted call at an old block on demand. Three RPC hosts gave us a clean failover set.
- CORS is open on the Wallet MCP, the QIELend API, Blockscout and the RPC, so a browser app could read all of them with no proxy.
- The QIELend builder API returned steps byte-equal to the calls we built ourselves (6 of 6 live plans) once we mapped one step name.
- Gas is negligible (about 1.125 gwei); the whole mainnet run cost cents.

## Friction & Suggestions

_Ordered by cost-to-discover: the items that ate the most build time come first._

### Infrastructure
**What we hit:** the QIE/USD oracle feed `0x3Bc617cF3A4Bb77003e4c556B87b13D556903D17` went more than a day without an update for most of the build.
**Cost to discover:** present for the whole two-day build (26.7 h old on Nov 29 at 14:10 UTC, 40.8 h by Nov 30 morning); it shaped the contract design, not just a fix.
**Delta:** QIELend prices every loan from this feed, and the QIELend API itself reports `oracleStale: true`; the feed updated again on Nov 30 at about 18:40 UTC.
**Impact:** we had to design a price guard that only accepts a stale feed when the QIEDEX pool corroborates it, which can delay a rescue in a fast move.
**Evidence:** `LIVETEST-REPORT.md` V2-FEED, `WIRE-REPORT.md` (QIE/USD feed row, PARTIAL)
**Suggestion:** publish the feed's heartbeat and deviation threshold, and alert when it misses one; lenders and anyone building on QIELend need to know how stale "stale" can get.
_Severity: FRICTION_

**What we hit:** explorer source verification stays a partial match for a contract compiled with via-IR and immutables.
**Cost to discover:** spanned build and wire (one failed `forge script --verify`, then two manual re-submissions of the exact standard-json).
**Delta:** `forge script --verify` against the Blockscout endpoint fails with `Response result is unexpectedly empty: status=1, message=OK`; the multipart upload only works with `;type=application/json` on the file part; after that, `is_fully_verified` stays false. Sourcify lists no chain 1990, so there is no second route.
**Impact:** judges see "partial match", so we had to ship our own bytecode-match script as proof.
**Evidence:** `BUILD-REPORT.md` DEV-017, `LIVETEST-REPORT.md` C1-VERIFY, `WIRE-REPORT.md` W-7
**Suggestion:** document the working Blockscout verification call for chain 1990 (including the content-type), check whether the partial match comes from the immutables handling, and register chain 1990 with Sourcify.
_Severity: FRICTION_

**What we hit:** the explorer's etherscan-style `getLogs` returns at most 500 rows and ignores `page` and `offset`.
**Cost to discover:** latent from build to wire (the census adapter shipped assuming 1000 rows and was caught only when wire read the live shape).
**Delta:** etherscan-compatible APIs page with `page`/`offset`; here both are ignored and the cap is 500, so a caller cannot tell a full window from a truncated one.
**Impact:** our census would have truncated silently once a topic passed 500 events.
**Evidence:** `WIRE-REPORT.md` W-1
**Suggestion:** honour `page`/`offset`, or document the 500 cap and return a flag when a response is truncated.
_Severity: FRICTION_

**What we hit:** the public RPC caps `eth_getLogs` at 10,000 blocks and ignores `eth_call` state overrides.
**Cost to discover:** found in livetest; a raw-log recompute of QIELend history took 656 chunked calls.
**Delta:** many EVM RPCs allow wider log ranges and accept the state-override argument; neither limit is documented.
**Impact:** slower independent recomputes, and no way to simulate "what if this loan were armed" without a fork.
**Evidence:** `LIVETEST-REPORT.md` V2-CEN, our livetest run notes (state overrides ignored)
**Suggestion:** document the range cap and override support on the network page.
_Severity: POLISH_

### Sponsor Integration
**What we hit:** the QIE Wallet MCP's `qie_get_tx_status` answers `success` for a mined QIELend borrow that QIELend itself failed.
**Cost to discover:** found in forge on Nov 29 and re-proven on 3 real failed borrows in wire and livetest.
**Delta:** the receipt has status 1, but QIELend emitted `Failure(3, 14, 4)` and no `Borrow`; Compound-style markets report errors this way, so receipt status alone is not success. Example: `0x732ed09973811f9bb0a0bb07dcb47f263f5f358443e2377192a049b1ad1e32ea`.
**Impact:** a wallet or agent trusting the MCP would tell a user their borrow worked when it did not; we built a status-truth panel to show the gap instead.
**Evidence:** `LIVETEST-REPORT.md` V2-ST-F1, `WIRE-REPORT.md` W-4
**Suggestion:** have `qie_get_tx_status` decode QIELend `Failure` events (topic `0x45b96fe442...`) and return a distinct failed-inside-protocol status.
_Severity: FRICTION_

**What we hit:** the QIELend builder API names the collateral step `enableCollateral`, where its own flow and Compound call it entering the market.
**Cost to discover:** found in wire; before the alias every new-user plan failed our byte-for-byte check and fell back to our own steps.
**Delta:** the step id is undocumented; the call underneath is `enterMarkets`.
**Impact:** none for users after the alias, but anyone validating builder output would reject every plan.
**Evidence:** `WIRE-REPORT.md` W-3
**Suggestion:** publish the builder's step ids and their underlying calls.
_Severity: POLISH_

**What we hit:** QIELend's comptroller admin is a single address with no code, so no timelock.
**Cost to discover:** found in interrogate by reading the admin slot.
**Delta:** `0x33a62B146026089dBCa9560E33521e9E0ad7004E` holds no contract code; nothing public says who controls it or what delay applies.
**Impact:** every integrator inherits that trust; we disclosed it in our README.
**Evidence:** `INTERROGATE-REPORT.md` F271
**Suggestion:** publish the admin arrangement (multisig, timelock plan) for QIELend.
_Severity: POLISH_

### Documentation
**What we hit:** the Terms page judging weights (4 x 25%) contradict the FAQ (30/25/15/15/15).
**Cost to discover:** found in intel; we had to pick one and assume the FAQ governs.
**Delta:** two official pages give different weights.
**Impact:** uncertainty about what judges reward.
**Evidence:** our pre-build intel notes on the hackathon site (kept outside this repo), terms page updated 11/18/2026
**Suggestion:** align the Terms page with the FAQ, or say which one governs.
_Severity: POLISH_

**What we hit:** the site promises canonical hackathon starter code at github.com/qieadmin, but qieadmin is a user account of registry forks and SDKs with no starter repo.
**Cost to discover:** found in intel.
**Delta:** no starter repo exists at the promised location.
**Impact:** every team starts from scratch on addresses and ABIs.
**Evidence:** our pre-build intel notes on the hackathon site (kept outside this repo)
**Suggestion:** publish one starter repo with the mainnet addresses (QUSDC, QIELend markets, QIEDEX router, oracle) and their ABIs.
_Severity: FRICTION_

**What we hit:** the qusdc-sdk README uses placeholder vault/wUSDC addresses and publishes no mainnet vault address.
**Cost to discover:** found in intel.
**Delta:** placeholder addresses only.
**Impact:** we read QUSDC's address from the chain instead.
**Evidence:** our pre-build intel notes on the hackathon site (kept outside this repo)
**Suggestion:** put the real mainnet addresses in the SDK README.
_Severity: POLISH_

**What we hit:** QIE ID / QIE Pass have no developer API or integration docs; qiepass.qie.digital is a JavaScript-only SPA.
**Cost to discover:** found in intel.
**Delta:** listed as hackathon components, no integration surface.
**Impact:** we could not claim either component.
**Evidence:** our pre-build intel notes on the hackathon site (kept outside this repo)
**Suggestion:** publish even a minimal resolve/verify API with one example.
_Severity: FRICTION_

**What we hit:** the winners block carries stale prize template text ($1,250 USDT + $1,250 QIE) inconsistent with the $5K/$3K/$2K table.
**Cost to discover:** found in intel.
**Delta:** two prize tables on one site.
**Impact:** minor confusion.
**Evidence:** our pre-build intel notes on the hackathon site (kept outside this repo)
**Suggestion:** remove the template text.
_Severity: POLISH_

### Developer Experience
**What we hit:** the Quickstart is testnet-only (chain 1983, testnet explorer) while the rule is mainnet-only; no mainnet quickstart.
**Cost to discover:** found in intel.
**Delta:** the only faucet is testnet; mainnet QIE had to be bought and sent to the deploy wallet.
**Impact:** an extra funding step before the first deploy.
**Evidence:** our pre-build intel notes on the hackathon site (kept outside this repo), our intel run notes
**Suggestion:** add a mainnet quickstart and a small builder gas grant for registered teams.
_Severity: FRICTION_

**What we hit:** the only Telegram link on the site is a Collab.Land token-gated stub (275 subs): no reachable public Q&A for judging details.
**Cost to discover:** found in intel.
**Delta:** no public channel for questions such as edits after the deadline.
**Impact:** we could not confirm rules before submitting.
**Evidence:** our pre-build intel notes on the hackathon site (kept outside this repo)
**Suggestion:** link the public Discord on the hackathon site and pin a rules FAQ there.
_Severity: POLISH_

**What we hit:** unofficial lookalike tokens (second WETH, second Wrapped QIE) on mainnet force hard-coded addresses.
**Cost to discover:** found in intel.
**Delta:** the Wallet MCP marks them `official:false`, but nothing else does.
**Impact:** we pin every address in one adapter file.
**Evidence:** our pre-build intel notes on the hackathon site (kept outside this repo)
**Suggestion:** publish an official token list (JSON) that apps can load.
_Severity: POLISH_

**What we hit:** the public home page client-fetches an admin-named route /api/admin/submissions for the winners block; possible data exposure (not probed).
**Cost to discover:** found in intel, deliberately not probed.
**Delta:** an admin-named path is called from a public page.
**Impact:** none to us; flagged in case it returns more than intended.
**Evidence:** our pre-build intel notes on the hackathon site (kept outside this repo)
**Suggestion:** check what that route returns to an anonymous caller.
_Severity: POLISH_

## Contributions
- **Blockscout 500-row cap:** when a page comes back with 500 rows, our adapter restarts the query from the last block it saw, drops duplicates, and refuses to truncate if a single block holds 500 or more logs (`adapters/qie/blockscout.ts`, PAGE_SIZE 500). Happy to share it as a snippet for the docs.
- **QIELend Failure decoding:** `web/features/status-truth/decode.ts` decodes QIELend `Failure(error, info, detail)` from a receipt by topic, which is what `qie_get_tx_status` would need. MIT-licensed, ready to lift.
- **Builder step ids:** our map of the builder's step ids to the underlying calls (`web/lib/engine/steps.ts`, including `enableCollateral`) could seed the builder docs.
- **Explorer verification:** the working multipart call (standard-json with `;type=application/json`) and `scripts/wire/bytecode-match.sh`, which proves a partial match is the deployed code outside the immutables.

## At a Glance
| Category | BLOCKER | FRICTION | POLISH |
|---|---|---|---|
| SDK / API | 0 | 0 | 0 |
| Documentation | 0 | 2 | 3 |
| Infrastructure | 0 | 3 | 1 |
| Developer Experience | 0 | 1 | 3 |
| Sponsor Integration | 0 | 1 | 2 |

## Shareable Summary
We built Kinline on QIELend during Hackathon 3.0, and the core worked well: a third party can repay a QIELend loan with `repayBorrowBehalf`, and our vault has done it 4 times on mainnet, once for a real borrower. Three things would help the next builder most. First, the QIE/USD feed went more than a day without an update for most of the event, and QIELend prices every loan from it; a published heartbeat and an alert would make lending on QIE much safer. Second, the Wallet MCP's `qie_get_tx_status` says `success` for a borrow QIELend failed (a `Failure` event), which a wallet or agent will repeat to users; we have an MIT decoder you are welcome to use. Third, explorer verification for chain 1990 needs a documented working call (and Sourcify support), since ours stayed a partial match.
