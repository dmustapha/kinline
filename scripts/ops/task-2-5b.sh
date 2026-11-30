#!/usr/bin/env bash
# Task 2.5 step 2: TEAM-R2 pledges 0.35 QIE for TEAM-B (vault swaps via QIEDEX), then activate.
set -euo pipefail
. "$(dirname "${BASH_SOURCE[0]}")/common.sh"
B=$TEAM_B_ADDRESS; P='pledges(address)(address,uint128,uint40,uint40,bool)'
echo "R2 bal before: $(cast balance $TEAM_R2_ADDRESS --rpc-url $R | xargs cast from-wei)"
cast call $V "pledgeQIE(address)" $B --value 0.35ether --from $TEAM_R2_ADDRESS --rpc-url $R
RC=$(cast send $V "pledgeQIE(address)" $B --value 0.35ether --private-key $TEAM_R2_PRIVATE_KEY --rpc-url $R --json)
T=$(echo "$RC" | jq -r .transactionHash); echo "status $(echo "$RC" | jq -r .status)"; rec pledge-qie $T; echo "pledge-qie $T"
echo "Pledged logs: $(echo "$RC" | jq -c '[.logs[]|select(.address|ascii_downcase=="'$(echo $V|tr A-Z a-z)'")|{t:.topics[0],d:.data}]')"
echo "Pledged sig candidates: $(cast keccak 'Pledged(address,address,uint256,uint256,uint40)' 2>&1)"
echo "pledge: $(cast call $V "$P" $B --rpc-url $R | tr '\n' ' ')"
cast call $V "activate(address)" $B --from $TEAM_CALLER_ADDRESS --rpc-url $R
T=$(cast send $V "activate(address)" $B --private-key $TEAM_CALLER_PRIVATE_KEY --rpc-url $R --json | jq -r .transactionHash); rec activate-b $T; echo "activate-b $T"
echo "pledge: $(cast call $V "$P" $B --rpc-url $R | tr '\n' ' ')"
echo "B debt: $(cast call $QQ 'borrowBalanceStored(address)(uint256)' $B --rpc-url $R)"
echo "R2 bal after: $(cast balance $TEAM_R2_ADDRESS --rpc-url $R | xargs cast from-wei)"
