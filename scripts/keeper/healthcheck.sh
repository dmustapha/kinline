#!/usr/bin/env bash
# File: scripts/keeper/healthcheck.sh
# Keeper health check. Exit 0 = healthy, 1 = unhealthy. Healthy means: the single-instance lock names a live process,
# and the keeper rewrote its state file within the last MAX_AGE_MIN minutes (it does so once per pass).
# Usage: bash scripts/keeper/healthcheck.sh            (run from anywhere)
#        MAX_AGE_MIN=5 bash scripts/keeper/healthcheck.sh
set -uo pipefail
HERE="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
LOCK="${KEEPER_LOCK_FILE:-$HERE/.keeper.lock}"
STATE="${KEEPER_STATE_FILE:-$HERE/keeper-state.json}"
MAX_AGE_MIN="${MAX_AGE_MIN:-5}"

[ -f "$LOCK" ] || { echo "UNHEALTHY: no lock file at $LOCK (keeper not running)"; exit 1; }
PID="$(cat "$LOCK")"
kill -0 "$PID" 2>/dev/null || { echo "UNHEALTHY: lock names pid $PID but it is not running"; exit 1; }
[ -f "$STATE" ] || { echo "UNHEALTHY: no state file yet at $STATE"; exit 1; }
if [ -n "$(find "$STATE" -mmin +"$MAX_AGE_MIN" 2>/dev/null)" ]; then
  echo "UNHEALTHY: state file not rewritten in $MAX_AGE_MIN minutes (keeper stuck?)"
  exit 1
fi
echo "HEALTHY: keeper pid $PID, state fresh within $MAX_AGE_MIN minutes"
