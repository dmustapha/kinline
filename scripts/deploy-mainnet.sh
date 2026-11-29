#!/usr/bin/env bash
# File: scripts/deploy-mainnet.sh
# Deploys KinVault to QIE mainnet (chain 1990), verifies it on the explorer, records deployments/mainnet.json.
# Default is a DRY RUN that sends nothing. A real deploy needs BOTH the --broadcast flag and KIN_SPEND_CONFIRMED=yes
# (INVARIANTS: never send a mainnet transaction before Dami confirms the funds and the spend limit).
# The deployer key is loaded from the gitignored env file inside this script and is NEVER printed. No set -x.
#
# Usage:  scripts/deploy-mainnet.sh                      dry run only
#         KIN_SPEND_CONFIRMED=yes scripts/deploy-mainnet.sh --broadcast
# Optional env: KIN_ENV_FILE (default: the gitignored env file one directory above the project),
#               TIP_BPS, MAX_FEED_AGE, BAND_BPS, SLIPPAGE_BPS (see contracts/script/Deploy.s.sol), QIE_RPC.
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
ENV_FILE="${KIN_ENV_FILE:-$ROOT/../.env}"
[ -f "$ENV_FILE" ] || { echo "env file not found: $ENV_FILE" >&2; exit 1; }
set -a; . "$ENV_FILE"; set +a
: "${DEPLOYER_PRIVATE_KEY:?DEPLOYER_PRIVATE_KEY is not set in the env file}"
: "${DEPLOYER_ADDRESS:?DEPLOYER_ADDRESS is not set in the env file}"

RPC="${QIE_RPC:-https://rpc5mainnet.qie.digital}"
EXPLORER_API="https://mainnet.qie.digital/api/"
MIN_BALANCE_WEI=20000000000000000   # 0.02 QIE; the dry run estimates about 0.007 to 0.009 QIE
MODE="dry"
[ "${1:-}" = "--broadcast" ] && MODE="broadcast"

[ "$(cast chain-id --rpc-url "$RPC")" = "1990" ] || { echo "RPC is not chain 1990" >&2; exit 1; }
BAL="$(cast balance "$DEPLOYER_ADDRESS" --rpc-url "$RPC")"
echo "deployer: $DEPLOYER_ADDRESS  balance (QIE): $(cast from-wei "$BAL")  mode: $MODE"
if [ "$MODE" = "broadcast" ]; then
  [ "${KIN_SPEND_CONFIRMED:-}" = "yes" ] || { echo "refusing: set KIN_SPEND_CONFIRMED=yes after Dami confirms the spend" >&2; exit 1; }
  [ "$(echo "$BAL >= $MIN_BALANCE_WEI" | bc)" = "1" ] || { echo "refusing: balance below 0.02 QIE" >&2; exit 1; }
fi

echo "== forge build"
( cd "$ROOT/contracts" && forge build >/dev/null )

echo "== forge script (the key is read from the environment by the script, never printed)"
FLAGS=(--rpc-url "$RPC")
[ "$MODE" = "broadcast" ] && FLAGS+=(--broadcast)
( cd "$ROOT/contracts" && forge script script/Deploy.s.sol "${FLAGS[@]}" 2>&1 | grep -v -i "private" )

if [ "$MODE" != "broadcast" ]; then
  echo "DRY RUN ONLY: nothing was sent and deployments/mainnet.json was not written."
  exit 0
fi

RUN="$ROOT/contracts/broadcast/Deploy.s.sol/1990/run-latest.json"
ADDR="$(jq -r '.transactions[] | select(.contractName=="KinVault") | .contractAddress' "$RUN" | head -n1)"
TX="$(jq -r '.transactions[] | select(.contractName=="KinVault") | .hash' "$RUN" | head -n1)"
BLOCK="$(cast receipt "$TX" blockNumber --rpc-url "$RPC")"
[ "$(cast code "$ADDR" --rpc-url "$RPC" | wc -c)" -gt 10 ] || { echo "no runtime code at $ADDR" >&2; exit 1; }
echo "KinVault: $ADDR  tx: $TX  block: $BLOCK"

echo "== verify on the explorer (Blockscout, via_ir: UNVERIFIED path U3, two attempts)"
VERIFIED=false
if ( cd "$ROOT/contracts" && forge verify-contract "$ADDR" src/KinVault.sol:KinVault --chain-id 1990 \
      --verifier blockscout --verifier-url "$EXPLORER_API" --rpc-url "$RPC" --guess-constructor-args --watch ); then
  VERIFIED=true
else
  echo "verify failed; writing standard-json input for a manual upload at $ROOT/deployments/kinvault.standard-input.json"
  ( cd "$ROOT/contracts" && forge verify-contract "$ADDR" src/KinVault.sol:KinVault --show-standard-json-input \
      > "$ROOT/deployments/kinvault.standard-input.json" ) || true
fi

mkdir -p "$ROOT/deployments"
jq -n --arg addr "$ADDR" --arg tx "$TX" --arg block "$BLOCK" --arg deployer "$DEPLOYER_ADDRESS" \
      --arg verified "$VERIFIED" --arg at "$(date -u +%Y-%m-%dT%H:%M:%SZ)" \
  '{chainId: 1990, kinVault: $addr, deployTx: $tx, deployBlock: ($block|tonumber), deployer: $deployer,
    verified: ($verified == "true"), deployedAt: $at,
    explorer: ("https://mainnet.qie.digital/address/" + $addr)}' > "$ROOT/deployments/mainnet.json"
echo "recorded $ROOT/deployments/mainnet.json"
echo "next: export KIN_VAULT_ADDRESS=$ADDR DEPLOY_BLOCK=$BLOCK for the keeper, then pnpm verify-claims"
