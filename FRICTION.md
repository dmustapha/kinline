# FRICTION: real traps we hit building on qie-mainnet, qie-stablecoin

> Derived from .organizer-feedback-state.json by utils/footgun-surface.sh: each trap is a friction the build actually logged, pinned to the artifact line it came from. Do not hand-edit; re-emit.

## Trap 1: QIE Oracle feed
- Symptom: The QIE/USD feed went more than a day without an update for most of the build (40.8 h on Nov 30), and QIELend prices every loan from it.
- Where it bit: LIVETEST-REPORT.md:75
- Workaround: Built a price guard that accepts a stale feed only when the QIEDEX pool corroborates it within 5 percent, and read the feed age live on every page.

## Trap 2: Blockscout verification
- Symptom: forge script --verify fails on the chain 1990 explorer with an empty response, and after a manual standard-json upload the source stays a partial match; Sourcify has no chain 1990.
- Where it bit: BUILD-REPORT.md:23, LIVETEST-REPORT.md:54
- Workaround: Uploaded the standard-json with ;type=application/json on the file part, and shipped scripts/wire/bytecode-match.sh to prove the match outside the immutables.

## Trap 3: qie-mainnet RPC
- Symptom: The public RPC caps eth_getLogs at 10,000 blocks and ignores eth_call state overrides; neither is documented.
- Where it bit: LIVETEST-REPORT.md:62
- Workaround: Chunked the raw-log recompute into 656 calls and used an anvil fork for armed what-if simulations.

## Trap 4: QIE Wallet MCP
- Symptom: qie_get_tx_status answers success for a mined QIELend borrow that QIELend failed with a Failure(3,14,4) event.
- Where it bit: LIVETEST-REPORT.md:73
- Workaround: Built a status-truth panel that decodes the QIELend Failure topic from the receipt and shows the chain verdict beside the MCP answer.
