#!/usr/bin/env bash
# Task 2.2: fund TEAM wallets from the deployer. Exact plan amounts; idempotent (skips wallets with a fundingTx).
set -euo pipefail
. "$(dirname "${BASH_SOURCE[0]}")/common.sh"
echo "before:"; bal
fund() { # NAME ADDR AMOUNT
  local done tx
  done=$(jq -r --arg a "$2" '.wallets[]|select(.address==$a).fundingTx' team-wallets.json)
  if [ "$done" != null ]; then echo "skip $1 (funded $done)"; return; fi
  cast call "$2" --from "$DEPLOYER_ADDRESS" --value "$3" --rpc-url $R > /dev/null   # dry run
  tx=$(cast send "$2" --value "$3" --private-key "$DEPLOYER_PRIVATE_KEY" --rpc-url $R --json | jq -r .transactionHash)
  jq --arg a "$2" --arg t "$tx" '(.wallets[]|select(.address==$a)).fundingTx=$t' team-wallets.json > .tw.tmp && mv .tw.tmp team-wallets.json
  ledger "fund-$1" "$tx" "$DEPLOYER_ADDRESS" "$2" "${3%ether}" 0 "Task 2.2"
  rec "fund-$1" "$tx"
  echo "$1 $2 $3 $tx"
}
fund TEAM_A "$TEAM_A_ADDRESS" 3.35ether
fund TEAM_B "$TEAM_B_ADDRESS" 2.07ether
fund TEAM_R1 "$TEAM_R1_ADDRESS" 0.05ether
fund TEAM_R2 "$TEAM_R2_ADDRESS" 0.40ether
fund TEAM_CALLER "$TEAM_CALLER_ADDRESS" 0.05ether
echo "after:"; bal
for n in TEAM_A TEAM_B TEAM_R1 TEAM_R2 TEAM_CALLER; do a=$(eval echo \$${n}_ADDRESS); echo "$n $(cast balance $a --rpc-url $R | xargs cast from-wei)"; done
