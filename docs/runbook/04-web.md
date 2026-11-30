# 04 Web (S3) and the Vercel guard

## Local
```bash
cd kinline   # the repository root
pnpm typecheck && pnpm test:web
pnpm build:web
pnpm --filter @kinline/web exec next start -p 3917 &     # a free port; kill it when done (kill %1)
curl -s localhost:3917/proof | rg -c 'mainnet.qie.digital/tx/'
```
The vault address, deploy block and deploy tx default to the committed `deployments/mainnet.json`, so a build with no env still shows the real contract. `NEXT_PUBLIC_*` env values override them.

## What /proof reads
- `deployments/mainnet.json` (contract, deploy tx)
- `evidence/proof-txs.json` (every transaction and the refusal calls, via `web/lib/proof.ts`)
- `evidence/claims.json` (the numbers; recompute with `pnpm verify-claims`)
- `team-wallets.json` (TEAM labels)

## Vercel settings (no secret here)
- Root Directory `web`
- Include source files outside the root directory: ON (the app imports `../shared`, `../adapters`, `../evidence`, `../deployments`)
- Install command `pnpm install --frozen-lockfile`
- Build command `pnpm build`
- If the monorepo settings do not stick: a root `vercel.json` with `{"framework":"nextjs","installCommand":"pnpm install --frozen-lockfile","buildCommand":"pnpm build:web","outputDirectory":"web/.next"}`.

## Public env (all non-secret)
`NEXT_PUBLIC_KIN_VAULT_ADDRESS`, `NEXT_PUBLIC_DEPLOY_BLOCK`, `NEXT_PUBLIC_DEPLOY_TX`, `NEXT_PUBLIC_ARMED_BORROWER`, `NEXT_PUBLIC_SPARE_BORROWER`, `NEXT_PUBLIC_RECORDED_RESCUE_TX`, `NEXT_PUBLIC_REPO_URL`. The deployer key, the keeper key and every TEAM key are never put on the host.

## The Vercel guard
`vercel link` and `vercel env` can overwrite `web/.env.local`. Always go through the guarded wrapper, which backs the file up and restores it:
```bash
source ~/.qie-hack-backup/vercel-safe.sh && vercel_safe link --yes --project kinline
ls web/.env.local     # must still exist
```
Never call plain `vercel` in this repo. If the file went missing, restore from `~/.qie-hack-backup/web.env.local.*` (newest) or rebuild it from `deployments/mainnet.json` and `evidence/proof-txs.json`.

## Smoke on the live URL
```bash
curl -s https://<live-url>/api/health | jq .ok          # true
curl -s https://<live-url>/proof | rg -c 'b78138a7'     # the rescue hash is on the page
```
