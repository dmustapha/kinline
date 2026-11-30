#!/bin/bash
# Wire DH-1: ONE-SHOT local keeper runs, KEEPER_ARMED unset (the keeper can never send). Keeper key is loaded INSIDE this
# script (the file's other keys stay unexported) and never printed. Logs, state and lock go to a scratch dir, not the repo.
# Usage: keeper-once.sh <scenario>
#   fresh      no state file: scans from the deploy block
#   oldstate   an old-format state file (no vault field): must be rejected and rescanned once
#   failover   QIE_RPC_URLS lists a dead local port first, then the official nodes
#   health     runs healthcheck.sh against the state the last run left (lock must be gone: one-shot exits)
set -uo pipefail
ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
SCR=${KIN_SCRATCH:-${TMPDIR:-/tmp}}/wire/keeper
mkdir -p "$SCR"
RPC=https://rpc5mainnet.qie.digital
SCENARIO=${1:?scenario}
. "${KIN_SECRETS_DIR:-$ROOT/..}/.env.team"
KEEPER_ADDR=$KEEPER_ADDRESS
export KEEPER_PRIVATE_KEY
unset KEEPER_ARMED KEEPER_WATCH_ONLY QIE_RPC_URL QIE_RPC_URLS
export KIN_VAULT_ADDRESS=$(jq -r .kinVault "$ROOT/deployments/mainnet.json")
export DEPLOY_BLOCK=$(jq -r .deployBlock "$ROOT/deployments/mainnet.json")
export KEEPER_LOG_FILE=$SCR/keeper.log KEEPER_STATE_FILE=$SCR/keeper-state.json KEEPER_LOCK_FILE=$SCR/.keeper.lock
export POLL_SECONDS=60

NONCE_BEFORE=$(cast nonce "$KEEPER_ADDR" --rpc-url $RPC)
BAL_BEFORE=$(cast balance "$KEEPER_ADDR" --rpc-url $RPC)
case "$SCENARIO" in
  fresh) rm -f "$KEEPER_STATE_FILE" "$KEEPER_LOG_FILE" "$KEEPER_LOCK_FILE";;
  oldstate) rm -f "$KEEPER_LOG_FILE" "$KEEPER_LOCK_FILE"; echo '{"lastBlock":"12263000","borrowers":["0x0000000000000000000000000000000000000001"]}' >"$KEEPER_STATE_FILE";;
  failover) rm -f "$KEEPER_STATE_FILE" "$KEEPER_LOG_FILE" "$KEEPER_LOCK_FILE"
            export QIE_RPC_URLS="http://127.0.0.1:1,http://127.0.0.1:2,https://rpc1mainnet.qie.digital,https://rpc2mainnet.qie.digital";;
  loop) rm -f "$KEEPER_STATE_FILE" "$KEEPER_LOG_FILE" "$KEEPER_LOCK_FILE"
        cd "$ROOT/scripts/keeper"
        "$ROOT/node_modules/.bin/tsx" keeper.ts >"$SCR/loop.out" 2>&1 &
        KPID=$!
        sleep 14
        echo "loop keeper started (unarmed), lock: $(cat "$KEEPER_LOCK_FILE" 2>/dev/null | cut -d: -f1) wrapper pid $KPID"
        bash "$ROOT/scripts/keeper/healthcheck.sh"; echo "healthcheck exit $?"
        # stop exactly what this scenario started: the tsx wrapper and its node child, then prove they are gone
        pkill -TERM -P "$KPID" 2>/dev/null; kill -TERM "$KPID" 2>/dev/null; sleep 4
        pkill -KILL -P "$KPID" 2>/dev/null; kill -KILL "$KPID" 2>/dev/null
        echo "alive after stop? $(kill -0 "$KPID" 2>/dev/null && echo YES || echo no); lock gone? $( [ -e "$KEEPER_LOCK_FILE" ] && echo NO || echo yes)"
        echo "loop log tail:"; tail -3 "$SCR/loop.out" | cut -c1-300
        echo "keeper nonce after: $(cast nonce "$KEEPER_ADDR" --rpc-url $RPC) (before $NONCE_BEFORE)"; exit 0;;
  health) bash "$ROOT/scripts/keeper/healthcheck.sh"; echo "healthcheck exit $?"; exit 0;;
  *) echo "unknown scenario"; exit 1;;
esac

echo "scenario=$SCENARIO armed-env='${KEEPER_ARMED:-<unset>}' keeper=$KEEPER_ADDR nonce=$NONCE_BEFORE balance=$BAL_BEFORE"
cd "$ROOT/scripts/keeper"
"$ROOT/node_modules/.bin/tsx" keeper.ts --once 2>&1 | cut -c1-600
echo "exit=${PIPESTATUS[0]}"
echo "keeper nonce after: $(cast nonce "$KEEPER_ADDR" --rpc-url $RPC) (before $NONCE_BEFORE)  balance after: $(cast balance "$KEEPER_ADDR" --rpc-url $RPC) (before $BAL_BEFORE)"
echo "lock file left behind? $( [ -e "$KEEPER_LOCK_FILE" ] && echo YES || echo no)"
echo "state file: $(cat "$KEEPER_STATE_FILE" 2>/dev/null | cut -c1-300)"
