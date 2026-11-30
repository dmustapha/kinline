# Submission status
_Last updated: 2026-12-01, after the submission form (facts re-read at block 12,292,043)_

## Status
- [x] KinVault deployed and source-verified on QIE mainnet: 0xedf560be4cd840f4cf1b31f980567e9ee9d67873 (tx 0xc1b73418e090c5c3b64d3d38af1fcaf0ecf2504c6e42470840aa5e808ad269b4, block 12261151). The explorer shows a partial match; `bash scripts/wire/bytecode-match.sh` proves the committed source builds the deployed bytecode.
- [x] One real mainnet rescue on a disclosed TEAM position (tx 0xb78138a7ac3e76f5aab992fd51ef1b9bed77a57b4aa1f9c0b6e0e3054563e86a, block 12262350), then a full repay and a release; 29 recorded transactions, all status 1. On Nov 30 three more rescues: a cold-wallet press on the live site (0x74b6df651a01fdd100a133f2bed94a32e1b4625c42d3cd7bd4ac2cc8a209cbe9), the rescue of a real third-party QIELend loan (0xeb8028a0951c7ed55035c0d4198bef3662f95c7b9b956b332e4cd45a3cc9f2d5) and a fourth on the re-armed TEAM loan (0xeef4ec81684f366de102916c18f88f4e0dbd9a8a697c2d583eed5680a64e666d).
- [x] Contract tests: 68 of 68 mainnet-fork tests pass against the deployed bytecode (42 build, 5 debug witnesses, 21 adversarial).
- [x] Web app live at https://kinline-eta.vercel.app: every page and API route answers on the public URL, no login wall.
- [x] Public repository: https://github.com/dmustapha/kinline, with README, CHANGELOG, MIT license and CI running the same offline gate as local (`bash scripts/verify.sh`).
- [x] Headline numbers recompute from chain with `pnpm verify-claims`: 16 borrowers ever, 53 repays, 5 third-party repays (all ours), 0 liquidations, at block 12,292,043.
- [x] Keeper runs unarmed as a scheduled GitHub Actions job (read-only, unfunded key, presses nothing).
- [ ] Gas drip on the public deployment. Off by design until the team adds the dust key on the host.
- [ ] Keeper armed. Waits until after the demo is recorded.
- [x] Submission form filled by hand at the deadline (Nov 30, 23:59 WAT). No confirmation screenshot is in the repo.
- [ ] Demo video link: the YouTube upload does not resolve publicly yet (oEmbed 404 on both readings of the ID); the film is in the repo at submission/demo-video.mp4.

## Known limitations
- Every backer and presser is a TEAM wallet. The census reports 1 external address, the rescued third-party borrower, who took no action. No outside user is claimed.
- No always-on keeper host: the free VM could not be launched (no capacity). Anyone can press Rescue by hand.
- Wallet connect is proven with a fresh signer the site discovered over EIP-6963 (the cold-wallet press), not yet with a QIE Wallet or MetaMask extension on chain 1990.
- The status-truth panel's Wallet MCP answer depends on a third-party endpoint. If it is down the panel says unreachable and the loop is unaffected.
- Contract-bound limits of the deployed, immutable bytecode are listed in `LIMITATIONS.md`.
