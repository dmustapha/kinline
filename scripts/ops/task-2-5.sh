#!/usr/bin/env bash
# Task 2.5: TEAM-B live borrow, TEAM-R2 plain-QIE pledge through QIEDEX, activate. Stops on any unexpected read.
set -euo pipefail
. "$(dirname "${BASH_SOURCE[0]}")/common.sh"
bal
K=$TEAM_B_PRIVATE_KEY; B=$TEAM_B_ADDRESS; F=$TEAM_B_ADDRESS
P='pledges(address)(address,uint128,uint40,uint40,bool)'
snd() { cast send "$@" --rpc-url $R --json | jq -r .transactionHash; }
cast call $WQIE "deposit()" --value 2ether --from $F --rpc-url $R; echo "wrap $(snd $WQIE 'deposit()' --value 2ether --private-key $K)"
cast call $WQIE "approve(address,uint256)(bool)" $QW 2000000000000000000 --from $F --rpc-url $R
echo "approve $(snd $WQIE 'approve(address,uint256)(bool)' $QW 2000000000000000000 --private-key $K)"
D=$(cast call $QW 'mint(uint256)(uint256)' 2000000000000000000 --from $F --rpc-url $R); echo "mint dry: $D"; [ "$D" = 0 ] || { echo "mint dry-run nonzero, abort"; exit 3; }
echo "mint $(snd $QW 'mint(uint256)(uint256)' 2000000000000000000 --private-key $K)"
echo "enter dry: $(cast call $COMP 'enterMarkets(address[])(uint256[])' "[$QW]" --from $F --rpc-url $R)"
echo "enter $(snd $COMP 'enterMarkets(address[])(uint256[])' "[$QW]" --private-key $K)"
echo "qW shares: $(cast call $QW 'balanceOf(address)(uint256)' $B --rpc-url $R)"
D=$(cast call $QQ 'borrow(uint256)(uint256)' 100000 --from $F --rpc-url $R); echo "borrow dry: $D"; [ "$D" = 0 ] || { echo "borrow dry-run nonzero, abort"; exit 3; }
T=$(snd $QQ 'borrow(uint256)(uint256)' 100000 --private-key $K); rec b-borrow $T; echo "b-borrow $T"
echo "B debt: $(cast call $QQ 'borrowBalanceStored(address)(uint256)' $B --rpc-url $R)"
echo "B health: $(cast call $V 'health(address)(uint256,uint256)' $B --rpc-url $R | tr '\n' ' ')"
echo "B qusdc: $(cast call $QUSDC 'balanceOf(address)(uint256)' $B --rpc-url $R)"
