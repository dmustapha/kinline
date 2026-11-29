#!/usr/bin/env bash
# Phase 4: fund ONLY the DUST wallet (0.35 QIE) and the KEEPER wallet (0.05 QIE) from the deployer.
# Usage: bash scripts/ops/fund-dust-keeper.sh dry | send
set -uo pipefail
. "$(dirname "$0")/common.sh"
MODE=${1:-dry}
D_ADDR=$(jq -r '.wallets[]|select(.label=="TEAM DUST-DRIP").address' team-wallets.json)
K_ADDR=$(jq -r '.wallets[]|select(.label=="TEAM KEEPER").address' team-wallets.json)
echo "dust=$D_ADDR keeper=$K_ADDR"; bal
for pair in "dust-wallet-fund:$D_ADDR:0.35" "keeper-wallet-fund:$K_ADDR:0.05"; do
  IFS=: read -r label to amt <<< "$pair"
  after=$(echo "$START_BAL - $(cast balance "$DEPLOYER_ADDRESS" --rpc-url $R | xargs cast from-wei) + $amt" | bc -l)
  if [ "$(echo "$after > 6.6" | bc -l)" = 1 ]; then echo "STOP: $label would push outflow to $after (> 6.6)"; exit 8; fi
  gas=$(cast estimate "$to" --value "${amt}ether" --from "$DEPLOYER_ADDRESS" --rpc-url $R) || { echo "dry-run failed for $label"; exit 3; }
  echo "dry-run ok $label amount=$amt QIE gas=$gas"
  [ "$MODE" = send ] || continue
  tx=$(cast send "$to" --value "${amt}ether" --private-key "$DEPLOYER_PRIVATE_KEY" --rpc-url $R --json | jq -r .transactionHash)
  echo "SENT $label tx=$tx"
  ledger "$label" "$tx" "$DEPLOYER_ADDRESS" "$to" "$amt" 0 "Phase 4 gas float, approved by Dami within the 6.6 alert line"
done
bal
for a in "$D_ADDR" "$K_ADDR"; do echo "balance $a $(cast balance "$a" --rpc-url $R | xargs cast from-wei)"; done
