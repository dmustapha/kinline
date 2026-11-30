# Feedback threads

Questions raised by reviewers of Kinline (our own adversarial review rounds and the checks a judge is likely to run), each with the answer and what changed because of it. New questions from judges are added here as they arrive.

---

### 1. "The footer says the team runs the keeper through Dec 5. Is that true?"

**Answer.** It was not. No always-on keeper host exists: the free VM could not be launched for lack of capacity, and the keeper had only ever run unarmed from a developer machine.

**Change.** The sentence was rewritten on the footer, `/keeper`, `/proof` and every doc to the true state: the keeper is unarmed, a GitHub Actions job with an unfunded key is scheduled for one read-only pass every 5 minutes and presses nothing (GitHub runs schedules best effort, and at submission the only pass on record was started by hand), and anyone can press Rescue by hand. `web/test/deploy-keeper-honesty.test.ts` fails if a page claims a team-run keeper again.

---

### 2. "Can I rotate `x-forwarded-for` to get around the rate limits?"

**Answer.** Not on the live deployment. We measured it on https://kinline-eta.vercel.app: 26 requests to `/api/status-truth`, each with a fresh spoofed `x-forwarded-for`, `x-real-ip` and `x-vercel-forwarded-for`, were cut off with 429 after 20, the same count as plain requests. The platform overwrites those headers, and the limiter keys on them.

**Change.** None to the code (`web/lib/rate-limit.ts` already prefers the platform header, pinned by `web/test/debug-p6-dust-rate-limit.test.ts`). `LIMITATIONS.md` now records the measurement and the residual: a self-hosted server without such a proxy would be spoofable. The gas drip's money cap never depended on the limiter.

---

### 3. "Two server instances could both send a drip before the explorer indexes the first one. Can the 0.30 QIE cap be exceeded?"

**Answer.** It could, before the fix. A black-box run with two production instances inside the indexing lag sent 0.36 QIE.

**Change.** Each drip is now signed with the exact dust-wallet nonce the cap was checked against, so no drip past the cap can be mined however many instances run. Three black-box runs stop at exactly 0.30 QIE (`web/test/stress-dust-abuse.test.ts`, `scripts/stress/blackbox.mjs`).

---

### 4. "Why does `/api/dust` answer 503?"

**Answer.** On purpose. The public deployment holds no signing key, and without one the route answers `503 DISABLED`. No deployer, keeper or TEAM key is ever put on the host.

**Change.** `LIMITATIONS.md` and the README say the drip is off on the public deployment; the drip is turned on only by a deliberate team step that adds one disclosed dust key holding cents.

---

### 5. "The explorer shows a partial match. Is the verified source the deployed code?"

**Answer.** Yes. The build uses `bytecode_hash = none`, so the deployed bytecode carries no metadata hash, which is the likely reason a full match is unreachable. Two re-submissions did not change the badge and Sourcify has no chain 1990.

**Change.** `scripts/wire/bytecode-match.sh` compiles the committed standard-json input with solc 0.8.24 and compares it with the deployed runtime code; it prints `MATCH-OUTSIDE-IMMUTABLES`. Every doc says "partial match", never "fully verified".

---

### 6. "If the second press is refused, why does it say Cooldown and not Healthy?"

**Answer.** `rescue` checks the one-hour cooldown before it checks health, so a press right after a rescue reverts `Cooldown()` (`0xb0782df7`); `Healthy(hf)` only appears after the hour.

**Change.** The demo copy said "Healthy" on a Cooldown revert; it now shows the real revert. Both refusals are recorded as read-only calls with their block numbers in `evidence/proof-txs.json`.

---

### 7. "Are any of the 16 borrowers or the third-party repays your users?"

**Answer.** No. 16 borrowers ever on QIELend includes our two TEAM borrowers, and both third-party repays are ours (our probe before the vault existed and the vault's own rescue). Every Kinline participant so far is a labelled TEAM wallet.

**Change.** An early figure ("13 borrowers", "0 of 60 third-party repays") could not be reproduced and was retracted in `HONESTY-LEDGER.md`. The census tiers TEAM, funded-by-us and external. Since Nov 30 external lists one address, the QIELend borrower a TEAM pledge rescued, which took no action and is not a user.
