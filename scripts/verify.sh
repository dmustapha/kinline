#!/usr/bin/env bash
# The ONE release-gate command, reused byte-identical in local dev and CI: bash scripts/verify.sh
# Offline tiers only: typecheck, keeper and drip unit tests, web unit tests. No key, no credentials.
# The live tier (web/test/integration.live.test.ts, web/features/status-truth/live.test.ts) is excluded:
# those suites run only under RUN_LIVE=1, which this script unsets, and are started by `pnpm test:web:live`.
set -euo pipefail
cd "$(dirname "$0")/.."
unset RUN_LIVE
pnpm typecheck
pnpm test:ts
pnpm test:web
echo "VERIFY-OK (offline tiers; live tier not run)"
