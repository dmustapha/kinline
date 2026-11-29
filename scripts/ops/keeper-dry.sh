#!/usr/bin/env bash
# Phase 4: one DRY keeper pass (eth_call only, sends nothing) on a chosen NON-TEAM borrower against mainnet.
# Usage: bash scripts/ops/keeper-dry.sh 0xBORROWER
set -uo pipefail
. "$(dirname "$0")/common.sh"
B=$(echo "${1:?borrower address}" | tr 'A-F' 'a-f')
if jq -e --arg b "$B" '.wallets[] | select(.address|ascii_downcase==$b)' team-wallets.json >/dev/null; then echo "REFUSED: $B is a TEAM wallet"; exit 2; fi
SCR=${SCRATCH:-/tmp/kinline-keeper-dry}; mkdir -p "$SCR"
unset KEEPER_ARMED
KIN_VAULT_ADDRESS=$V KEEPER_WATCH_ONLY=$B KEEPER_LOG_FILE=$SCR/k.log KEEPER_STATE_FILE=$SCR/s.json KEEPER_LOCK_FILE=$SCR/.lock \
  pnpm --silent --filter @kinline/keeper dry
rm -rf "$SCR"
