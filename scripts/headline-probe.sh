#!/usr/bin/env bash
# headline-probe.sh: executes the Kinline headline primitive ONCE on QIE mainnet (chain 1990), minimal cost.
# A real third-party QIELend repayBorrowBehalf: swap 0.25 QIE -> QUSDC (QIEDEX), approve, repay 0.01 QUSDC for a live borrower.
# Loads the deployer key from the gitignored ../.env internally and NEVER prints it. No set -x.
set -euo pipefail
ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
set -a; . "$ROOT/.env"; set +a
RPC="${QIE_RPC:-https://rpc5mainnet.qie.digital}"
ROUTER=0x08cd2e72e156D8563B4351eb4065C262A9f553Ef
WQIE=0x0087904D95BEe9E5F24dc8852804b547981A9139
QUSDC=0x3F43DA82eC9A4f5285F10FaF1F26EcA7319E5DA5
QQUSDC=0x3ecd3b3fa22cc251301ba78f4ba014f78b6fe542
BORROWER=0x8cda928514d6f03a2f3b6d0c592bd45c92218300
REPAY=10000   # 0.01 QUSDC (6 decimals)
STEP="${1:-all}"
bal() { cast from-wei "$(cast balance "$DEPLOYER_ADDRESS" --rpc-url "$RPC")"; }
show() { jq -c '{status,transactionHash,gasUsed,blockNumber}'; }
echo "deployer: $DEPLOYER_ADDRESS  QIE before: $(bal)"
echo "borrower debt before (raw 6dp): $(cast call $QQUSDC 'borrowBalanceStored(address)(uint256)' $BORROWER --rpc-url "$RPC")"
if [ "$STEP" = "all" ] || [ "$STEP" = "swap" ]; then
  echo "== swap 0.25 QIE -> QUSDC"
  DL=$(( $(date +%s) + 600 ))
  cast send $ROUTER "swapExactETHForTokens(uint256,address[],address,uint256)(uint256[])" 41000 "[$WQIE,$QUSDC]" "$DEPLOYER_ADDRESS" $DL \
    --value 0.25ether --rpc-url "$RPC" --private-key "$DEPLOYER_PRIVATE_KEY" --json | show
fi
echo "QUSDC balance (raw): $(cast call $QUSDC 'balanceOf(address)(uint256)' "$DEPLOYER_ADDRESS" --rpc-url "$RPC")"
if [ "$STEP" = "all" ] || [ "$STEP" = "repay" ]; then
  echo "== approve qQUSDC for $REPAY"
  cast send $QUSDC "approve(address,uint256)(bool)" $QQUSDC $REPAY --rpc-url "$RPC" --private-key "$DEPLOYER_PRIVATE_KEY" --json | show
  echo "== dry-run repayBorrowBehalf (eth_call, expect 0 = success)"
  cast call $QQUSDC "repayBorrowBehalf(address,uint256)(uint256)" $BORROWER $REPAY --from "$DEPLOYER_ADDRESS" --rpc-url "$RPC"
  echo "== REAL third-party repayBorrowBehalf"
  cast send $QQUSDC "repayBorrowBehalf(address,uint256)(uint256)" $BORROWER $REPAY --rpc-url "$RPC" --private-key "$DEPLOYER_PRIVATE_KEY" --json | show
  echo "borrower debt after (raw 6dp): $(cast call $QQUSDC 'borrowBalanceStored(address)(uint256)' $BORROWER --rpc-url "$RPC")"
fi
echo "deployer QIE after: $(bal)  QUSDC left (raw): $(cast call $QUSDC 'balanceOf(address)(uint256)' "$DEPLOYER_ADDRESS" --rpc-url "$RPC")"
