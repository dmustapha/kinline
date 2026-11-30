#!/usr/bin/env bash
set -euo pipefail
. "$(dirname "${BASH_SOURCE[0]}")/common.sh"
for W in A B R1 R2 CALLER; do eval AD=\$TEAM_${W}_ADDRESS; echo "$W qie=$(cast balance $AD --rpc-url $R | xargs cast from-wei) qusdc=$(cast call $QUSDC 'balanceOf(address)(uint256)' $AD --rpc-url $R | awk '{print $1}')"; done
