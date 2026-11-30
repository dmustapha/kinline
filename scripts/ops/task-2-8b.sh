#!/usr/bin/env bash
# Task 2.8 step 2: after rescue block ts 17:09:27Z + 3660s, capture the Healthy refusal (read-only). Waits with periodic read-only checks.
. "$(dirname "${BASH_SOURCE[0]}")/common.sh"
UNTIL=$(date -u -j -f '%Y-%m-%dT%H:%M:%SZ' 2026-11-29T18:10:30Z +%s)
while [ "$(date -u +%s)" -lt "$UNTIL" ]; do
  echo "$(date -u +%FT%TZ) A preview: $(cast call $V 'previewRescue(address)(uint256,uint256,uint256,uint256,bool)' $TEAM_A_ADDRESS --rpc-url $R | tr '\n' ' ') guard: $(cast call $V 'guardedPrice()(uint256,uint256,uint256,uint256,bool)' --rpc-url $R | tr '\n' ' ')"
  echo "  dry: $(cast call $V 'rescue(address)(uint256,uint256)' $TEAM_A_ADDRESS --from $TEAM_CALLER_ADDRESS --rpc-url $R 2>&1 | tail -1)"
  sleep 540
done
echo "CAPTURE $(date -u +%FT%TZ) block $(cast block-number --rpc-url $R)"
cast call $V 'previewRescue(address)(uint256,uint256,uint256,uint256,bool)' $TEAM_A_ADDRESS --rpc-url $R
cast call $V 'rescue(address)(uint256,uint256)' $TEAM_A_ADDRESS --from $TEAM_CALLER_ADDRESS --rpc-url $R 2>&1 | tail -2
cast sig 'Healthy(uint256)'; cast sig 'Cooldown()'
cast block-number --rpc-url $R
echo CAPTURE-DONE
