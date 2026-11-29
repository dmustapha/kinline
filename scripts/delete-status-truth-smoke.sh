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
if rg -l -i 'mcp|qie_get_' "$TMP/web" "$TMP/scripts" "$TMP/shared" "$TMP/adapters" --glob '!node_modules' --glob '!.next' --glob '!*.tsbuildinfo'; then
  echo "FAIL: MCP references remain outside the deleted paths"; exit 1
fi
(cd "$TMP/web" && pnpm exec tsc --noEmit && pnpm exec next build && pnpm exec vitest run)
echo "DELETE-SMOKE PASS: web builds and tests pass with status-truth deleted"
