#!/bin/bash
# Read-only live probes of the QIE seams. No key, no write. Output is appended to wire-results/seams-rpc.txt by the caller.
RPCS="https://rpc5mainnet.qie.digital https://rpc1mainnet.qie.digital https://rpc2mainnet.qie.digital"
V=0xedf560be4cd840f4cf1b31f980567e9ee9d67873
Q=0x3EcD3b3fa22Cc251301BA78F4Ba014f78B6FE542
ROUTER=0x08cd2e72e156D8563B4351eb4065C262A9f553Ef
PAIR=0x73a3cCF7da7e473ed2e9994aE764f0E30f4e4DFe
FEED=0x3Bc617cF3A4Bb77003e4c556B87b13D556903D17
QUSDC=0x3F43DA82eC9A4f5285F10FaF1F26EcA7319E5DA5
WQIE=0x0087904D95BEe9E5F24dc8852804b547981A9139
R=https://rpc5mainnet.qie.digital
for r in $RPCS; do
  echo "RPC $r chainId=$(curl -s -m 15 -X POST $r -H 'content-type: application/json' -d '{"jsonrpc":"2.0","id":1,"method":"eth_chainId","params":[]}' | jq -r .result) block=$(cast block-number --rpc-url $r)"
done
echo "--- ARCH rows (Integration Map health checks)"
echo "qQUSDC.getCash=$(cast call $Q 'getCash()(uint256)' --rpc-url $R)"
echo "router.factory=$(cast call $ROUTER 'factory()(address)' --rpc-url $R)"
echo "router.WETH=$(cast call $ROUTER 'WETH()(address)' --rpc-url $R)"
echo "pair.getReserves=$(cast call $PAIR 'getReserves()(uint112,uint112,uint32)' --rpc-url $R | tr '\n' ' ')"
echo "pair.token0=$(cast call $PAIR 'token0()(address)' --rpc-url $R) token1=$(cast call $PAIR 'token1()(address)' --rpc-url $R)"
echo "QUSDC.decimals=$(cast call $QUSDC 'decimals()(uint8)' --rpc-url $R) symbol=$(cast call $QUSDC 'symbol()(string)' --rpc-url $R)"
echo "QUSDC.balanceOf(vault)=$(cast call $QUSDC 'balanceOf(address)(uint256)' $V --rpc-url $R)"
echo "QUSDC.totalSupply=$(cast call $QUSDC 'totalSupply()(uint256)' --rpc-url $R)"
echo "--- oracle"
OUT=$(cast call $FEED 'latestRoundData()(uint80,int256,uint256,uint256,uint80)' --rpc-url $R)
echo "$OUT" | tr '\n' ' '; echo
UPD=$(echo "$OUT" | sed -n 4p | awk '{print $1}')
NOW=$(cast block latest --field timestamp --rpc-url $R)
echo "feed.updatedAt=$UPD chain.now=$NOW age_seconds=$((NOW-UPD)) decimals=$(cast call $FEED 'decimals()(uint8)' --rpc-url $R)"
echo "--- DEX quote"
echo "getAmountsOut(1 QIE,[WQIE,QUSDC])=$(cast call $ROUTER 'getAmountsOut(uint256,address[])(uint256[])' 1000000000000000000 "[$WQIE,$QUSDC]" --rpc-url $R)"
echo "--- DEX min-out guard (eth_call only, nothing sent): absurd amountOutMin must revert"
cast call $ROUTER 'swapExactETHForTokens(uint256,address[],address,uint256)(uint256[])' 999999999999 "[$WQIE,$QUSDC]" 0x0000000000000000000000000000000000000001 99999999999 --value 0.01ether --from 0xc4Bd90e6b3F7ba72579C708a5c2AA08b28ed034D --rpc-url $R 2>&1 | tail -2
echo "--- vault"
echo "vault.code_len=$(cast code $V --rpc-url $R | wc -c) tipBps=$(cast call $V 'tipBps()(uint256)' --rpc-url $R)"
