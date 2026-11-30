#!/bin/bash
# Wire: prove none of the real keys (dust, keeper, TEAM, deployer) appears in the built client bundle, the build output,
# the wire evidence files or the server log. Keys are loaded INSIDE this script and only COUNTS are printed.
set -uo pipefail
ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
. "${KIN_SECRETS_DIR:-$ROOT/..}/.env.team"
total=0
check() { # name value
  local name=$1 val=$2
  [ -n "$val" ] || { echo "$name: (not set in env files)"; return; }
  local hex=${val#0x}
  local hits=0
  for d in "$ROOT/web/.next" "$ROOT/wire-results" "$ROOT/scripts" "$ROOT/deployments" "$ROOT/evidence" "$ROOT/docs" "$ROOT/submission" "${KIN_SCRATCH:-${TMPDIR:-/tmp}}/wire/server.log"; do
    [ -e "$d" ] || continue
    n=$(grep -rIliF "$hex" "$d" 2>/dev/null | wc -l | tr -d ' ')
    hits=$((hits + n))
  done
  echo "$name: files containing it = $hits"
  total=$((total + hits))
}
check DUST_PRIVATE_KEY "${DUST_PRIVATE_KEY:-}"
check KEEPER_PRIVATE_KEY "${KEEPER_PRIVATE_KEY:-}"
check TEAM_A_PRIVATE_KEY "${TEAM_A_PRIVATE_KEY:-}"
check TEAM_B_PRIVATE_KEY "${TEAM_B_PRIVATE_KEY:-}"
check TEAM_CALLER_PRIVATE_KEY "${TEAM_CALLER_PRIVATE_KEY:-}"
# the deployer key is covered by the debug keyscan (tree and history); this script never reads the deployer env file
echo "TOTAL key-bearing files: $total"
[ "$total" -eq 0 ] && echo "LEAK-SCAN CLEAN" || echo "LEAK-SCAN HIT"
