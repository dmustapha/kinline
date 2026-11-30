#!/usr/bin/env bash
# Read-only wait loop: recheck guard and preview every 9 minutes until 17:06:00Z (armed 16:04:58Z + 1h + margin).
UNTIL=$(date -u -j -f '%Y-%m-%dT%H:%M:%SZ' 2026-11-29T17:06:00Z +%s)
while [ "$(date -u +%s)" -lt "$UNTIL" ]; do
  bash "$(dirname "${BASH_SOURCE[0]}")/task-2-6.sh" 2>&1 | grep -E "^now|A preview|^guardedPrice|dry rescue|outflow"
  echo ---
  sleep 540
done
bash "$(dirname "${BASH_SOURCE[0]}")/task-2-6.sh" 2>&1
echo WAIT-DONE
