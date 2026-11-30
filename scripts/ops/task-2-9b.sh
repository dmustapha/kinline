#!/usr/bin/env bash
# Task 2.9 step 3: TEAM-B swaps 0.02 QIE for dust QUSDC, repays in full, TEAM-CALLER releases, remainder to TEAM-R2.
set -euo pipefail
. "$(dirname "${BASH_SOURCE[0]}")/common.sh"
B=$TEAM_B_ADDRESS; C=$TEAM_CALLER_ADDRESS; MAX=$(cast max-uint); P='pledges(address)(address,uint128,uint40,uint40,bool)'
chk() { echo "$1 debt $(cast call $QQ 'borrowBalanceStored(address)(uint256)' $B --rpc-url $R) recs $(cast call $V 'records(address)(uint32,uint32,uint128)' $B --rpc-url $R | tr '\n' ' ') pledge $(cast call $V "$P" $B --rpc-url $R | tr '\n' ' ') Bqusdc $(cast call $QUSDC 'balanceOf(address)(uint256)' $B --rpc-url $R | awk '{print $1}') R2qusdc $(cast call $QUSDC 'balanceOf(address)(uint256)' $TEAM_R2_ADDRESS --rpc-url $R | awk '{print $1}')"; }
send() { local lbl=$1; shift; local rc; rc=$(cast send "$@" --json); local t; t=$(echo "$rc" | jq -r .transactionHash); echo "$lbl tx $t status $(echo "$rc" | jq -r .status)"; rec $lbl $t; echo "$rc" > /tmp/.lastrc 2>/dev/null || true; LAST=$t; }
echo "paused: $(cast call $COMP 'borrowGuardianPaused(address)(bool)' $QQ --rpc-url $R)"
chk BEFORE
DL=$(( $(date +%s) + 600 ))
cast call $ROUTER "swapExactETHForTokens(uint256,address[],address,uint256)(uint256[])" 1 "[$WQIE,$QUSDC]" $B $DL --value 0.02ether --from $B --rpc-url $R
send b-swap-dust $ROUTER "swapExactETHForTokens(uint256,address[],address,uint256)(uint256[])" 1 "[$WQIE,$QUSDC]" $B $DL --value 0.02ether --private-key $TEAM_B_PRIVATE_KEY --rpc-url $R
ledger b-swap-dust $LAST $B $ROUTER 0.02 0 "TEAM-B swaps 0.02 QIE for dust QUSDC to cover accrued interest"
cast call $QUSDC "approve(address,uint256)(bool)" $QQ $MAX --from $B --rpc-url $R
send b-approve $QUSDC "approve(address,uint256)(bool)" $QQ $MAX --private-key $TEAM_B_PRIVATE_KEY --rpc-url $R
echo "dry repay: $(cast call $QQ 'repayBorrow(uint256)(uint256)' $MAX --from $B --rpc-url $R)"
send b-repay-full $QQ "repayBorrow(uint256)(uint256)" $MAX --private-key $TEAM_B_PRIVATE_KEY --rpc-url $R
chk AFTER-REPAY
echo "dry release: $(cast call $V 'release(address)' $B --from $C --rpc-url $R 2>&1 | tr '\n' ' ')"
RC=$(cast send $V "release(address)" $B --private-key $TEAM_CALLER_PRIVATE_KEY --rpc-url $R --json)
T=$(echo "$RC" | jq -r .transactionHash); echo "release-b tx $T status $(echo "$RC" | jq -r .status)"; rec release-b $T
echo "release logs: $(echo "$RC" | jq -c '[.logs[]|select(.address|ascii_downcase=="'$(echo $V|tr A-Z a-z)'")|{t:.topics,d:.data}]')"
chk AFTER-RELEASE
bash "$(dirname "${BASH_SOURCE[0]}")/team-bal.sh"
