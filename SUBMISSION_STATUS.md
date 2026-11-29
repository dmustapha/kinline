# Submission status
_Last updated: forge phase 2 part B (2026-11-29, about 12:30 WAT)_

## Status
- [x] KinVault, PriceGuard and interfaces written, compiled and tested: 35 of 35 mainnet-fork tests pass (deployed: see the next lines).
- [x] Keeper, drip core, claims verifier and deploy script written and tested (14 TypeScript tests).
- [x] Web app written, `pnpm typecheck` clean, `pnpm build` compiles 13 pages, 42 unit tests pass, 6 live read-only tests pass, 5 Playwright smoke tests pass.
- [x] Status-truth feature is deletable: the delete-smoke build and tests pass without it.
- [x] `evidence/claims.json` recomputed from chain (as of block 12263517: 16 borrowers ever, 50 repays, 2 third-party repays, 0 liquidations; before our own TEAM activity 14 / 47 / 1, so the rise is our wallets, not market growth).
- [x] KinVault deployed and verified on QIE mainnet (0xedf560be4cd840f4cf1b31f980567e9ee9d67873, tx 0xc1b73418e090c5c3b64d3d38af1fcaf0ecf2504c6e42470840aa5e808ad269b4, block 12261151; explorer is_verified true).
- [x] One real mainnet rescue (tx 0xb78138a7ac3e76f5aab992fd51ef1b9bed77a57b4aa1f9c0b6e0e3054563e86a, block 12262350, on a disclosed TEAM position).
- [ ] Web app live on a public URL.
- [ ] Keeper running on a free server.
- [ ] Staged TEAM position built from real transactions.
- [ ] Demo video, README, form fields, public repo.

## Known limitations / blockers
- KinVault is not deployed. Reason: blocked on Dami confirming funds and the spend limit (the deployer holds 11.08 QIE, nothing spent yet).
- Wallet connect is not tested on a real QIE Wallet or MetaMask on chain 1990. Reason: not testable without a wallet in this build (risk U2); first test happens at deploy.
- Explorer verification of a via_ir contract is unproven (risk U3). Reason: needs the first real verification attempt, planned before the 09:00 WAT checkpoint.
- The dust route's send path and `seed-demo.ts --execute` have not run. Reason: no mainnet write was allowed while building; both are covered by local fakes or plan mode only.
- The keeper has no free server yet. Reason: Dami provides access at deploy time; the GitHub Actions cron is the fallback.
- Domain and project X handle do not exist. Reason: Dami ruled them later.
- Demand is zero and the census reports `EXTERNAL_COUNT 0`. Reason: no outside user has used the product; none is claimed.
- The status-truth panel's Wallet MCP answer depends on a third-party endpoint. Reason: a presentation feature; if it is down the panel says unreachable and the loop is unaffected.
