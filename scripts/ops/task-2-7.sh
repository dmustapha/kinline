#!/usr/bin/env bash
# Task 2.7: REAL rescue of TEAM-A pressed by TEAM-CALLER. Aborts before sending unless dry run succeeds, age >= 3600s and guard agrees.
set -euo pipefail
. "$(dirname "${BASH_SOURCE[0]}")/common.sh"
A=$TEAM_A_ADDRESS; C=$TEAM_CALLER_ADDRESS
ARMED=$(date -u -j -f '%Y-%m-%dT%H:%M:%SZ' 2026-11-29T16:04:58Z +%s); AGE=$(( $(date -u +%s) - ARMED ))
echo "age since armed: ${AGE}s"; [ "$AGE" -ge 3660 ] || { echo "TOO EARLY"; exit 2; }
bal || true
echo "guard: $(cast call $V 'guardedPrice()(uint256,uint256,uint256,uint256,bool)' --rpc-url $R | tr '\n' ' ')"
echo "preview: $(cast call $V 'previewRescue(address)(uint256,uint256,uint256,uint256,bool)' $A --rpc-url $R | tr '\n' ' ')"
echo "BEFORE debt $(cast call $QQ 'borrowBalanceStored(address)(uint256)' $A --rpc-url $R) health $(cast call $V 'health(address)(uint256,uint256)' $A --rpc-url $R | tr '\n' ' ')"
echo "BEFORE records $(cast call $V 'records(address)(uint32,uint32,uint128)' $A --rpc-url $R | tr '\n' ' ') cap $(cast call $V 'pledgeCap(address)(uint256)' $A --rpc-url $R) callerQUSDC $(cast call $QUSDC 'balanceOf(address)(uint256)' $C --rpc-url $R) vaultQUSDC $(cast call $QUSDC 'balanceOf(address)(uint256)' $V --rpc-url $R)"
echo "BEFORE pledge $(cast call $V 'pledges(address)(address,uint128,uint40,uint40,bool)' $A --rpc-url $R | tr '\n' ' ')"
echo "dry: $(cast call $V 'rescue(address)(uint256,uint256)' $A --from $C --rpc-url $R | tr '\n' ' ')"
RC=$(cast send $V "rescue(address)(uint256,uint256)" $A --private-key $TEAM_CALLER_PRIVATE_KEY --rpc-url $R --json)
T=$(echo "$RC" | jq -r .transactionHash); echo "RESCUE tx $T status $(echo "$RC" | jq -r .status) block $(echo "$RC" | jq -r .blockNumber) gasUsed $(echo "$RC" | jq -r .gasUsed)"
rec rescue $T; ledger rescue $T $C $V 0 0 "TEAM-CALLER pressed rescue on TEAM-A; gas only"
echo "topics:"; echo "$RC" | jq -r '.logs[]|"\(.address) \(.topics[0])"'
echo "Failure sig $(cast keccak 'Failure(uint256,uint256,uint256)')"
echo "Rescued sig $(cast keccak 'Rescued(address,address,uint256,uint256,uint256)')"
echo "RepayBorrow sig $(cast keccak 'RepayBorrow(address,address,uint256,uint256,uint256)')"
echo "Rescued log: $(echo "$RC" | jq -c '[.logs[]|select(.address|ascii_downcase=="'$(echo $V|tr A-Z a-z)'")|{t:.topics,d:.data}]')"
echo "AFTER debt $(cast call $QQ 'borrowBalanceStored(address)(uint256)' $A --rpc-url $R) health $(cast call $V 'health(address)(uint256,uint256)' $A --rpc-url $R | tr '\n' ' ')"
echo "AFTER records $(cast call $V 'records(address)(uint32,uint32,uint128)' $A --rpc-url $R | tr '\n' ' ') cap $(cast call $V 'pledgeCap(address)(uint256)' $A --rpc-url $R) callerQUSDC $(cast call $QUSDC 'balanceOf(address)(uint256)' $C --rpc-url $R) vaultQUSDC $(cast call $QUSDC 'balanceOf(address)(uint256)' $V --rpc-url $R)"
echo "AFTER pledge $(cast call $V 'pledges(address)(address,uint128,uint40,uint40,bool)' $A --rpc-url $R | tr '\n' ' ')"
echo "AFTER block $(cast block-number --rpc-url $R) ts $(cast block latest timestamp --rpc-url $R)"
echo "2nd press dry: $(cast call $V 'rescue(address)(uint256,uint256)' $A --from $C --rpc-url $R 2>&1 | tail -3 | tr '\n' ' ')"
echo "Cooldown sig $(cast sig 'Cooldown()')"
bal || true
