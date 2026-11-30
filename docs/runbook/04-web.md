# 04 Web and the Vercel project

Live: https://kinline-eta.vercel.app (Vercel project `kinline`, production).

## Local
```bash
cd kinline   # the repository root
pnpm typecheck && pnpm test:web
pnpm build:web
pnpm --filter @kinline/web exec next start -p 3917 &     # a free port; kill it when done (kill %1)
curl -s localhost:3917/proof | grep -c 'mainnet.qie.digital/tx/'
```
The vault address, deploy block and deploy tx default to the committed `deployments/mainnet.json`, so a build with no env still shows the real contract. `NEXT_PUBLIC_*` env values override them.

## What /proof reads
- `deployments/mainnet.json` (contract, deploy tx)
- `evidence/proof-txs.json` (every transaction and the refusal calls, via `web/lib/proof.ts`)
- `evidence/claims.json` (the numbers; recompute with `pnpm verify-claims`)
- `team-wallets.json` (TEAM labels)

## Vercel project settings
- Framework Next.js, Root Directory `web`, "include source files outside the root directory" on (the app imports `../shared`, `../adapters`, `../evidence`, `../deployments`)
- Install command `pnpm install --frozen-lockfile`, Node 22
- Deployment protection off for production, so the public URL has no login wall

## Environment (all non-secret, production and preview)
`NEXT_PUBLIC_KIN_VAULT_ADDRESS`, `NEXT_PUBLIC_DEPLOY_BLOCK`, `NEXT_PUBLIC_DEPLOY_TX`, `NEXT_PUBLIC_RECORDED_RESCUE_TX`, `NEXT_PUBLIC_ARMED_BORROWER`, `NEXT_PUBLIC_SPARE_BORROWER`, `NEXT_PUBLIC_RPC_URL`, `NEXT_PUBLIC_REPO_URL`, `DRIP_ENABLED`, `DRIP_TOTAL_CAP_QIE` (0.30; a larger value is clamped).

No signing key is set on the host. The deployer key, the keeper key and every TEAM key are never put there. Without `DUST_PRIVATE_KEY` the drip route answers `503 DISABLED`, which is its designed no-key behaviour.

Turning the drip on is a team decision: add the dust key as a server-only (never `NEXT_PUBLIC_`) sensitive variable from a shell where the key is already loaded, then redeploy. Only the dust wallet's own nonce limits the total, so no other transaction may ever be sent from that wallet.

## Deploying
Deploy from a clean clone so only committed files are uploaded, and keep any local `web/.env.local` out of the way: `vercel link` writes an `.env.local` into the directory it runs in.
```bash
git clone https://github.com/dmustapha/kinline /tmp/kinline-deploy && cd /tmp/kinline-deploy
vercel link --yes --project kinline
vercel deploy --prod --yes
```

## Smoke on the live URL
```bash
curl -s https://kinline-eta.vercel.app/api/health | jq .ok                    # true
curl -s https://kinline-eta.vercel.app/proof | grep -c b78138a7               # the rescue hash is on the page
curl -s -X POST https://kinline-eta.vercel.app/api/dust -d '{}' -o /dev/null -w '%{http_code}\n'   # 503 while the drip is off
```
