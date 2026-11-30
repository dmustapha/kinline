#!/usr/bin/env bash
# File: scripts/delete-status-truth-smoke.sh
# INVARIANT 7 delete-smoke: copy the repo to a scratch directory, delete the whole status-truth feature (the Wallet MCP
# client, its API route and its page), then build the web app and run the web tests and the TypeScript tests. All must pass.
# Read-only against the real tree: it only reads the repo and writes to a mktemp directory, which it removes at the end.
set -euo pipefail
ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
TMP="$(mktemp -d)"
trap 'rm -rf "$TMP"' EXIT
rsync -a --exclude node_modules --exclude .next --exclude .git --exclude contracts "$ROOT/" "$TMP/"
ln -s "$ROOT/node_modules" "$TMP/node_modules"
rm -rf "$TMP/web/features/status-truth" "$TMP/web/app/api/status-truth" "$TMP/web/app/status-truth"
# Tests of the deleted feature go with it (a test that imports a deleted module is not a product dependency on it).
rm -f "$TMP"/web/test/*status-truth*
# Wire W-5: this check used `rg`, which is not installed in a plain bash, so the `if` was silently false and the scan never ran.
# grep is POSIX. The probe tooling under scripts/wire, the stress harness under scripts/stress (its fake Wallet MCP)
# and this script's own pattern are not product code.
if grep -rIl -i -E 'mcp|qie_get_' "$TMP/web" "$TMP/scripts" "$TMP/shared" "$TMP/adapters" \
     --exclude-dir=node_modules --exclude-dir=.next --exclude-dir=wire --exclude-dir=stress --exclude-dir=e2e --exclude='*.tsbuildinfo' --exclude=delete-status-truth-smoke.sh; then
  echo "FAIL: MCP references remain outside the deleted paths"; exit 1
fi
(cd "$TMP/web" && pnpm exec tsc --noEmit && pnpm exec next build && pnpm exec vitest run)
echo "DELETE-SMOKE PASS: web builds and tests pass with status-truth deleted"
