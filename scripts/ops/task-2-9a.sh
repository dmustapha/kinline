#!/usr/bin/env bash
# Task 2.9 steps 1,2,4: TEAM-A buys missing QUSDC (0.30 QIE), repays in full, TEAM-CALLER releases, then both borrowers unwind collateral.
set -euo pipefail
. "$(dirname "${BASH_SOURCE[0]}")/common.sh"
A=$TEAM_A_ADDRESS; C=$TEAM_CALLER_ADDRESS; MAX=$(cast max-uint); P='pledges(address)(address,uint128,uint40,uint40,bool)'
chk() { echo "$1 debt $(cast call $QQ 'borrowBalanceStored(address)(uint256)' $A --rpc-url $R) recs $(cast call $V 'records(address)(uint32,uint32,uint128)' $A --rpc-url $R | tr '\n' ' ') cap $(cast call $V 'pledgeCap(address)(uint256)' $A --rpc-url $R | awk '{print $1}') pledge $(cast call $V "$P" $A --rpc-url $R | tr '\n' ' ') Aqusdc $(cast call $QUSDC 'balanceOf(address)(uint256)' $A --rpc-url $R | awk '{print $1}') R1qusdc $(cast call $QUSDC 'balanceOf(address)(uint256)' $TEAM_R1_ADDRESS --rpc-url $R | awk '{print $1}')"; }
send() { local lbl=$1; shift; local rc t; rc=$(cast send "$@" --json); t=$(echo "$rc" | jq -r .transactionHash); echo "$lbl tx $t status $(echo "$rc" | jq -r .status)"; rec $lbl $t; LAST=$t; LASTRC=$rc; }
echo "paused: $(cast call $COMP 'borrowGuardianPaused(address)(bool)' $QQ --rpc-url $R)"
chk BEFORE
OUT=$(cast call $ROUTER "getAmountsOut(uint256,address[])(uint256[])" 300000000000000000 "[$WQIE,$QUSDC]" --rpc-url $R); MIN=$(echo "$OUT" | sed -E 's/.*, ([0-9]+) .*/\1/'); MIN=$((MIN*98/100)); echo "quote $OUT min $MIN"
DL=$(( $(date +%s) + 600 ))
cast call $ROUTER "swapExactETHForTokens(uint256,address[],address,uint256)(uint256[])" $MIN "[$WQIE,$QUSDC]" $A $DL --value 0.3ether --from $A --rpc-url $R
send a-swap-qusdc $ROUTER "swapExactETHForTokens(uint256,address[],address,uint256)(uint256[])" $MIN "[$WQIE,$QUSDC]" $A $DL --value 0.3ether --private-key $TEAM_A_PRIVATE_KEY --rpc-url $R
ledger a-swap-qusdc $LAST $A $ROUTER 0.3 0 "TEAM-A buys missing QUSDC to repay in full"
send a-approve $QUSDC "approve(address,uint256)(bool)" $QQ $MAX --private-key $TEAM_A_PRIVATE_KEY --rpc-url $R
echo "dry repay: $(cast call $QQ 'repayBorrow(uint256)(uint256)' $MAX --from $A --rpc-url $R)"
send a-repay-full $QQ "repayBorrow(uint256)(uint256)" $MAX --private-key $TEAM_A_PRIVATE_KEY --rpc-url $R
chk AFTER-REPAY
echo "dry release: $(cast call $V 'release(address)' $A --from $C --rpc-url $R 2>&1 | tr '\n' ' ')"
send release $V "release(address)" $A --private-key $TEAM_CALLER_PRIVATE_KEY --rpc-url $R
echo "release logs: $(echo "$LASTRC" | jq -c '[.logs[]|select(.address|ascii_downcase=="'$(echo $V|tr A-Z a-z)'")|{t:.topics,d:.data}]')"
chk AFTER-RELEASE
for W in A B; do eval K=\$TEAM_${W}_PRIVATE_KEY; eval AD=\$TEAM_${W}_ADDRESS
  U=$(cast call $QW "balanceOfUnderlying(address)(uint256)" $AD --rpc-url $R | awk '{print $1}'); echo "$W underlying $U"
  echo "$W dry redeem: $(cast call $QW 'redeemUnderlying(uint256)(uint256)' $U --from $AD --rpc-url $R)"
  send $(echo $W | tr A-Z a-z)-redeem $QW "redeemUnderlying(uint256)(uint256)" $U --private-key $K --rpc-url $R
  echo "$W WQIE bal $(cast call $WQIE 'balanceOf(address)(uint256)' $AD --rpc-url $R | awk '{print $1}')"
  send $(echo $W | tr A-Z a-z)-unwrap $WQIE "withdraw(uint256)" $U --private-key $K --rpc-url $R
  echo "$W qie $(cast balance $AD --rpc-url $R | xargs cast from-wei) QW left $(cast call $QW 'balanceOf(address)(uint256)' $AD --rpc-url $R | awk '{print $1}') debt $(cast call $QQ 'borrowBalanceStored(address)(uint256)' $AD --rpc-url $R | awk '{print $1}')"
done
bash "$(dirname "${BASH_SOURCE[0]}")/team-bal.sh"; bal || true
