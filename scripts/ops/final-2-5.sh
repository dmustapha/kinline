#!/usr/bin/env bash
set -euo pipefail
. "$(dirname "${BASH_SOURCE[0]}")/common.sh"
ledger team-b-supply-2qie n/a "$TEAM_B_ADDRESS" "qWQIE collateral" 0 0 "Task 2.5 internal TEAM-B spend, no deployer outflow"
ledger pledge-qie 0x4a160d61e61186bbbe52810627d0f7d3ba5075d2a3589908488c8c081aaed434 "$TEAM_R2_ADDRESS" "$V" 0.35 0 "Task 2.5 swapped by vault to 0.05872 QUSDC pledge"
bal
jq -r '[.[]|select(.from|ascii_downcase=="'$(echo $DEPLOYER_ADDRESS|tr A-Z a-z)'")|.qieOut|tonumber]|add' evidence/spend-ledger.json
for n in TEAM_A TEAM_B TEAM_R1 TEAM_R2 TEAM_CALLER; do a=$(eval echo \$${n}_ADDRESS); echo "$n qie=$(cast balance $a --rpc-url $R | xargs cast from-wei) qusdc=$(cast call $QUSDC 'balanceOf(address)(uint256)' $a --rpc-url $R)"; done
echo "A health: $(cast call $V 'health(address)(uint256,uint256)' $TEAM_A_ADDRESS --rpc-url $R | tr '\n' ' ')"
echo "B health: $(cast call $V 'health(address)(uint256,uint256)' $TEAM_B_ADDRESS --rpc-url $R | tr '\n' ' ')"
echo "A qW shares: $(cast call $QW 'balanceOf(address)(uint256)' $TEAM_A_ADDRESS --rpc-url $R)"
echo "feed/guard: $(cast call $V 'guardedPrice()(uint256,uint256,uint256,uint256,bool)' --rpc-url $R | tr '\n' ' ')"
echo "now $(date -u +%FT%TZ)"
