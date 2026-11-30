#!/usr/bin/env bash
# Task 2.4: TEAM-R1 pledges QUSDC for TEAM-A; activation guard then real activation.
set -euo pipefail
. "$(dirname "${BASH_SOURCE[0]}")/common.sh"
P='pledges(address)(address,uint128,uint40,uint40,bool)'
echo "pre-pledge: $(cast call $V "$P" $TEAM_A_ADDRESS --rpc-url $R | tr '\n' ' ')"
cast call $QUSDC "transfer(address,uint256)(bool)" $TEAM_R1_ADDRESS 80000 --from $TEAM_A_ADDRESS --rpc-url $R
T=$(cast send $QUSDC "transfer(address,uint256)(bool)" $TEAM_R1_ADDRESS 80000 --private-key $TEAM_A_PRIVATE_KEY --rpc-url $R --json | jq -r .transactionHash); rec r1-funded-qusdc $T; echo "r1-funded-qusdc $T"
echo "R1 qusdc: $(cast call $QUSDC 'balanceOf(address)(uint256)' $TEAM_R1_ADDRESS --rpc-url $R)"
A=$(cast send $QUSDC "approve(address,uint256)(bool)" $V 80000 --private-key $TEAM_R1_PRIVATE_KEY --rpc-url $R --json | jq -r .transactionHash); echo "approve $A"
cast call $V "pledgeQUSDC(address,uint256)" $TEAM_A_ADDRESS 80000 --from $TEAM_R1_ADDRESS --rpc-url $R
T=$(cast send $V "pledgeQUSDC(address,uint256)" $TEAM_A_ADDRESS 80000 --private-key $TEAM_R1_PRIVATE_KEY --rpc-url $R --json | jq -r .transactionHash); rec pledge-qusdc $T; echo "pledge-qusdc $T"
echo "pledge: $(cast call $V "$P" $TEAM_A_ADDRESS --rpc-url $R | tr '\n' ' ')"
echo "--- activation guard (caller has no pledge):"
cast call $V "activate(address)" $TEAM_CALLER_ADDRESS --from $TEAM_CALLER_ADDRESS --rpc-url $R 2>&1 | tail -1 || true
echo "NotPending selector: $(cast sig 'NotPending()')"
cast call $V "activate(address)" $TEAM_A_ADDRESS --from $TEAM_CALLER_ADDRESS --rpc-url $R
RC=$(cast send $V "activate(address)" $TEAM_A_ADDRESS --private-key $TEAM_CALLER_PRIVATE_KEY --rpc-url $R --json); T=$(echo "$RC" | jq -r .transactionHash); rec activate $T; echo "activate $T"
echo "activate logs topic0: $(echo "$RC" | jq -c '[.logs[]|select(.address|ascii_downcase=="'$(echo $V|tr A-Z a-z)'")|.topics[0]]')  Activated sig: $(cast sig-event 'Activated(address,uint256)' 2>&1)"
echo "pledge: $(cast call $V "$P" $TEAM_A_ADDRESS --rpc-url $R | tr '\n' ' ')"
echo "cap: $(cast call $V 'pledgeCap(address)(uint256)' $TEAM_A_ADDRESS --rpc-url $R)"
echo "now: $(date +%s)"
echo "TEAM_A debt: $(cast call $QQ 'borrowBalanceStored(address)(uint256)' $TEAM_A_ADDRESS --rpc-url $R)"
