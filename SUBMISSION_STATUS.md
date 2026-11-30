# Submission status
_Last updated: 2026-11-30, at the public deploy_

## Status
- [x] KinVault deployed and source-verified on QIE mainnet: 0xedf560be4cd840f4cf1b31f980567e9ee9d67873 (tx 0xc1b73418e090c5c3b64d3d38af1fcaf0ecf2504c6e42470840aa5e808ad269b4, block 12261151). The explorer shows a partial match; `bash scripts/wire/bytecode-match.sh` proves the committed source builds the deployed bytecode.
- [x] One real mainnet rescue on a disclosed TEAM position (tx 0xb78138a7ac3e76f5aab992fd51ef1b9bed77a57b4aa1f9c0b6e0e3054563e86a, block 12262350), then a full repay and a release; 29 recorded transactions, all status 1.
- [x] Contract tests: 68 of 68 mainnet-fork tests pass against the deployed bytecode (42 build, 5 debug witnesses, 21 adversarial).
- [x] Web app live at https://kinline-eta.vercel.app: every page and API route answers on the public URL, no login wall.
- [x] Public repository: https://github.com/dmustapha/kinline, with README, CHANGELOG, MIT license and CI running the same offline gate as local (`bash scripts/verify.sh`).
- [x] Headline numbers recompute from chain with `pnpm verify-claims`: 16 borrowers ever, 50 repays, 2 third-party repays (both ours), 0 liquidations.
- [x] Keeper runs unarmed as a scheduled GitHub Actions job (read-only, unfunded key, presses nothing).
- [ ] Gas drip on the public deployment. Off by design until the team adds the dust key on the host.
- [ ] Keeper armed. Waits until after the demo is recorded.
- [ ] Demo video and the submission form.

## Known limitations
- Every participant is a TEAM wallet and the census reports 0 external users. No outside user is claimed.
- No always-on keeper host: the free VM could not be launched (no capacity). Anyone can press Rescue by hand.
- Wallet connect has only been exercised with scripted providers, not yet on a real QIE Wallet or MetaMask on chain 1990.
- The status-truth panel's Wallet MCP answer depends on a third-party endpoint. If it is down the panel says unreachable and the loop is unaffected.
- Contract-bound limits of the deployed, immutable bytecode are listed in `LIMITATIONS.md`.
