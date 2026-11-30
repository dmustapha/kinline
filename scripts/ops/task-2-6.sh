#!/usr/bin/env bash
# Task 2.6: read-only guard + preview reads for TEAM-A and TEAM-B (no sends).
set -euo pipefail
. "$(dirname "${BASH_SOURCE[0]}")/common.sh"
echo "now $(date -u +%FT%TZ) block $(cast block-number --rpc-url $R)"
echo "guardedPrice: $(cast call $V 'guardedPrice()(uint256,uint256,uint256,uint256,bool)' --rpc-url $R | tr '\n' ' ')"
echo "feed: $(cast call 0x3Bc617cF3A4Bb77003e4c556B87b13D556903D17 'latestRoundData()(uint80,int256,uint256,uint256,uint80)' --rpc-url $R | tr '\n' ' ')"
for W in A B; do eval AD=\$TEAM_${W}_ADDRESS
echo "$W preview: $(cast call $V 'previewRescue(address)(uint256,uint256,uint256,uint256,bool)' $AD --rpc-url $R | tr '\n' ' ')"
echo "$W debt: $(cast call $QQ 'borrowBalanceStored(address)(uint256)' $AD --rpc-url $R)"; done
echo "borrowGuardianPaused: $(cast call $COMP 'borrowGuardianPaused(address)(bool)' $QQ --rpc-url $R)"
echo "dry rescue A: $(cast call $V 'rescue(address)(uint256,uint256)' $TEAM_A_ADDRESS --from $TEAM_CALLER_ADDRESS --rpc-url $R 2>&1 | tr '\n' ' ')"
bal || true
