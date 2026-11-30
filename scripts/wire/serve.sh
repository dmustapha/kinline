#!/bin/bash
# Wire helper: start / stop the built web app (next start) on a FREE port, tracking the pid.
#   serve.sh start <port> [with-dust-key]   serve.sh stop
# With "with-dust-key" the dust signer key is loaded from the team env file INSIDE this script and exported only to the
# server process; it is never printed. The pid file lets `stop` kill exactly what this script started.
set -euo pipefail
ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
PIDFILE=${KIN_SCRATCH:-${TMPDIR:-/tmp}}/wire/server.pid
LOG=${KIN_SCRATCH:-${TMPDIR:-/tmp}}/wire/server.log
mkdir -p "$(dirname "$PIDFILE")"

case "${1:-}" in
  start)
    PORT=${2:?port}
    if lsof -nP -iTCP:"$PORT" -sTCP:LISTEN >/dev/null 2>&1; then echo "port $PORT is busy, refusing"; exit 2; fi
    if [ "${3:-}" = "with-dust-key" ]; then
      # no `set -a`: only the dust key is exported to the server, the TEAM and keeper keys in the same file stay unexported
      . "${KIN_SECRETS_DIR:-$ROOT/..}/.env.team"
      export DUST_PRIVATE_KEY
      export DRIP_ENABLED=true DRIP_TOTAL_CAP_QIE=0.30
    else
      unset DUST_PRIVATE_KEY || true
    fi
    cd "$ROOT/web"
    nohup "$ROOT/node_modules/.bin/next" start -p "$PORT" -H 127.0.0.1 >"$LOG" 2>&1 &
    echo $! >"$PIDFILE"
    for i in $(seq 1 40); do
      if curl -s -m 2 "http://127.0.0.1:$PORT/api/health" >/dev/null 2>&1; then echo "up on $PORT pid $(cat "$PIDFILE")"; exit 0; fi
      sleep 1
    done
    echo "server did not come up"; tail -5 "$LOG"; exit 1
    ;;
  stop)
    if [ -f "$PIDFILE" ]; then
      PID=$(cat "$PIDFILE")
      # next start forks a child server; kill the group members by ppid chain
      pkill -P "$PID" 2>/dev/null || true
      kill "$PID" 2>/dev/null || true
      sleep 1
      kill -0 "$PID" 2>/dev/null && kill -9 "$PID" 2>/dev/null || true
      rm -f "$PIDFILE"
      echo "stopped $PID"
    else
      echo "no pid file"
    fi
    ;;
  *) echo "usage: serve.sh start <port> [with-dust-key] | stop"; exit 1;;
esac
