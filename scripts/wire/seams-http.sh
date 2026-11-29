#!/bin/bash
# Read-only live probes: Blockscout, QIELend API, Wallet MCP. No key, no write.
B=https://mainnet.qie.digital
V=0xedf560be4cd840f4cf1b31f980567e9ee9d67873
Q=0x3EcD3b3fa22Cc251301BA78F4Ba014f78B6FE542
RESCUE=0xb78138a7ac3e76f5aab992fd51ef1b9bed77a57b4aa1f9c0b6e0e3054563e86a
A=https://api.qielend.qie.digital
echo "=== Blockscout"
for page in 1 2; do
  echo "logs page=$page offset=3: $(curl -s -m 20 "$B/api?module=logs&action=getLogs&fromBlock=0&toBlock=latest&address=$Q&page=$page&offset=3" | jq -c '{status,message,n:(.result|length),first:(.result[0].transactionHash//null)}')"
done
echo "logs (vault, all): $(curl -s -m 20 "$B/api?module=logs&action=getLogs&fromBlock=12261000&toBlock=latest&address=$V&page=1&offset=1000" | jq -c '{status,n:(.result|length)}')"
echo "txlist(deployer) page1 offset1: $(curl -s -m 20 "$B/api?module=account&action=txlist&address=0xc4Bd90e6b3F7ba72579C708a5c2AA08b28ed034D&page=1&offset=1&sort=asc" | jq -c '{status,message,n:(.result|length),hash:.result[0].hash,isError:.result[0].isError}')"
echo "txlist(empty addr): $(curl -s -m 20 "$B/api?module=account&action=txlist&address=0x00000000000000000000000000000000000dEaD1&page=1&offset=5" | jq -c '{status,message,result}')"
echo "v2 smart-contract: $(curl -s -m 20 $B/api/v2/smart-contracts/$V | jq -c '{is_verified,is_partially_verified,is_fully_verified,name,compiler_version,optimization_enabled,evm_version,verified_via_sourcify,sourcify_repo_url}')"
echo "v2 tx raw_input head: $(curl -s -m 20 $B/api/v2/transactions/$RESCUE | jq -c '{status,method,from:.from.hash,to:.to.hash,raw_input_head:(.raw_input[0:10]),raw_len:(.raw_input|length),decoded:(.decoded_input.method_call//null)}')"
echo "v2 address txs: $(curl -s -m 20 "$B/api/v2/addresses/$V/transactions" | jq -c '{n:(.items|length),next:(.next_page_params!=null)}')"
echo "v2 stats: $(curl -s -m 20 $B/api/v2/stats | jq -c '{total_transactions,total_addresses,average_block_time}')"
echo "=== QIELend API"
for p in /protocol /markets "/quote?supplyQie=2&borrowQusdc=0.1" "/health"; do
  code=$(curl -s -m 20 -o /tmp/qlend.$$ -w '%{http_code}' "$A$p"); echo "GET $p -> HTTP $code $(head -c 300 /tmp/qlend.$$ | tr '\n' ' ')"
done
rm -f /tmp/qlend.$$
echo "=== Wallet MCP"
H='content-type: application/json'; AC='accept: application/json, text/event-stream'
curl -s -m 20 -X POST https://mcp.qie.digital/mcp -H "$H" -H "$AC" -d '{"jsonrpc":"2.0","id":1,"method":"tools/list"}' | grep '^data:' | sed 's/^data: //' | jq -c '[.result.tools[]|{name,props:(.inputSchema.properties|keys)}]'
for h in 0x732ed09973811f9bb0a0bb07dcb47f263f5f358443e2377192a049b1ad1e32ea 0x3a26a6b5fe0d52d076a86b55bf432593f8262738417dabcfd90e0866844fec44 0x584c59e95a2d053d5c58c71b26c24b1d142d6bf2171ddf57dafce5960c136ae7; do
  body=$(curl -s -m 20 -X POST https://mcp.qie.digital/mcp -H "$H" -H "$AC" -d "{\"jsonrpc\":\"2.0\",\"id\":1,\"method\":\"tools/call\",\"params\":{\"name\":\"qie_get_tx_status\",\"arguments\":{\"txHash\":\"$h\",\"network\":\"mainnet\"}}}" | grep '^data:' | sed 's/^data: //')
  echo "qie_get_tx_status $h -> $(echo "$body" | jq -c '.result.content[0].text' | head -c 300)"
done
