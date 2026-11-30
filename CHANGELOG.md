# Changelog

All notable changes to Kinline. Dates are UTC.

## [1.0.0] - 2026-11-30

First public release, deployed for QIE Hackathon 3.0 (Mainnet Edition).

### Added
- Public repository and the live web app at https://kinline-eta.vercel.app (Vercel, stateless, no signing key on the host).
- README with a 60-second verification path, the mainnet transaction table, the honesty ledger and the status legend; MIT license; this changelog.
- `submission/JUDGES.md`, `submission/JUDGE_GUIDE.md` and `submission/FEEDBACK.md` as the judge entry points.
- Scheduled keeper pass (`keeper-once.yml`) running unarmed with an unfunded key: read-only, presses nothing.
- Regression test that no page claims a team-run keeper (`web/test/deploy-keeper-honesty.test.ts`).

### Changed
- Next.js 15.1.3 to 15.1.12 (patched for CVE-2025-66478; the host refuses the unpatched version).
- Keeper wording on the footer, `/keeper`, `/proof` and the docs now states the true state: unarmed, read-only, anyone can press Rescue.
- `/api/health` reports `build: "local"` instead of an empty string when no commit id is available.
- Ops and wire scripts resolve paths relative to the repository and read secrets from `KIN_SECRETS_DIR` (default: the directory above the repo).
- GitHub Actions pinned to full commit SHAs.

### Verified on the live deployment
- Every page and API route answers 200 on the public URL; `/api/dust` answers `503 DISABLED` with no key set.
- The rate limiters key on the platform-set client address: spoofed `x-forwarded-for`, `x-real-ip` and `x-vercel-forwarded-for` headers do not reset the limit.

## [0.9.0] - 2026-11-30

Hardening before the public deploy.

### Added
- Adversarial fork suite against the deployed KinVault bytecode at its real address (21 tests: pool dump and pump around a rescue, stale-feed boundary, cooldown, slot squatting, reentrancy through the real router, record gaming).
- Black-box harness for the API routes: production build, two instances, fake chain, explorer and Wallet MCP.
- Design system ("Ledger Line"), logo, favicon and the `/skin` style sheet.

### Fixed
- Gas drip total cap held across two server instances inside the explorer indexing lag (each drip is signed with the exact nonce the cap was checked against).
- Keeper: a saved height above the chain head, a short reorg, a stuck nonce and a lost lock.
- `/api/status-truth` limited to 20 lookups a minute per caller, so it cannot be used to hammer the Wallet MCP.

## [0.5.0] - 2026-11-29

Mainnet proof and integration.

### Added
- KinVault deployed and source-verified on QIE mainnet: `0xedf560be4cd840f4cf1b31f980567e9ee9d67873`, block 12261151.
- A real rescue on a disclosed TEAM position (tx `0xb78138a7...e86a`), a full repay and a release; refusals recorded as read-only calls.
- `/proof`, `/census`, `/status-truth`, the presenter `/demo` and public rescue pages.
- `pnpm verify-claims` recomputes the headline numbers from chain logs; `scripts/clean-room.sh` reproduces them from a fresh clone.

### Fixed
- Dust ledger and census funding hops failed open; borrow-step allowlist compared only the target; the demo said Healthy on a Cooldown revert.
- Explorer log reader treated a 500-row page as complete; status-truth decoder misread any multi-word log as a Failure; the QIELend builder's `enableCollateral` step was rejected.

## [0.1.0] - 2026-11-29

### Added
- KinVault with five layers (price guard, pledge, activation, rescue executor, standing record), mainnet-fork tests, keeper, drip core, web app scaffold.
