#!/bin/bash
# Wire helper: read-only facts about the dust wallet. Loads the team env file INSIDE this script; prints addresses and
# balances only, never a key.
set -euo pipefail
ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
ENVFILE="${KIN_SECRETS_DIR:-$ROOT/..}/.env.team"
RPC=https://rpc5mainnet.qie.digital
set -a; . "$ENVFILE"; set +a
DERIVED=$(cast wallet address --private-key "$DUST_PRIVATE_KEY")
echo "dust address: $DUST_ADDRESS"
if [ "$DERIVED" = "$DUST_ADDRESS" ]; then echo "key matches address: yes"; else echo "key matches address: NO"; fi
echo "dust balance QIE: $(cast balance "$DUST_ADDRESS" --ether --rpc-url $RPC)"
echo "dust nonce latest: $(cast nonce "$DUST_ADDRESS" --rpc-url $RPC) pending: $(cast nonce "$DUST_ADDRESS" --block pending --rpc-url $RPC)"
echo "keeper address: $KEEPER_ADDRESS balance QIE: $(cast balance "$KEEPER_ADDRESS" --ether --rpc-url $RPC)"
curl -s "https://mainnet.qie.digital/api?module=account&action=txlist&address=$DUST_ADDRESS&sort=asc&page=1&offset=500" | jq -c '{status,message,n:(.result|length)}'
