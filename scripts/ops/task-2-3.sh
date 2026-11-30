#!/usr/bin/env bash
# Task 2.3: build TEAM-A near-line position. Steps 1-2 always; step 3 only with EXECUTE=yes.
set -euo pipefail
. "$(dirname "${BASH_SOURCE[0]}")/common.sh"
echo "balance:"; bal
echo "borrowGuardianPaused qQUSDC: $(cast call $COMP 'borrowGuardianPaused(address)(bool)' $QQ --rpc-url $R)"
echo "mintGuardianPaused qWQIE:    $(cast call $COMP 'mintGuardianPaused(address)(bool)' $QW --rpc-url $R)"
echo "markets qWQIE: $(cast call $COMP 'markets(address)(bool,uint256)' $QW --rpc-url $R | tr '\n' ' ')"
echo "cash qQUSDC: $(cast call $QQ 'getCash()(uint256)' --rpc-url $R)"
SEED_ADDRESS=$TEAM_A_ADDRESS SEED_QIE=3 SEED_TARGET_HF=1.18 pnpm seed:plan
if [ "${EXECUTE:-no}" = yes ]; then
  grep -q 'Dami confirmed funds and spend limit' HONESTY-LEDGER.md
  KIN_SPEND_CONFIRMED=yes SEED_QIE=3 SEED_TARGET_HF=1.18 pnpm seed:execute
fi
echo "debt: $(cast call $QQ 'borrowBalanceStored(address)(uint256)' $TEAM_A_ADDRESS --rpc-url $R)"
echo "health: $(cast call $V 'health(address)(uint256,uint256)' $TEAM_A_ADDRESS --rpc-url $R | tr '\n' ' ')"
echo "TEAM_A qusdc: $(cast call $QUSDC 'balanceOf(address)(uint256)' $TEAM_A_ADDRESS --rpc-url $R)"
echo "TEAM_A qie: $(cast balance $TEAM_A_ADDRESS --rpc-url $R | xargs cast from-wei)"
