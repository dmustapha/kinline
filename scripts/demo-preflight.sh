#!/usr/bin/env bash
# Read-only demo preflight: answers "can the presenter press Rescue right now, and is anything going to surprise us?"
# It never signs or sends. Needs cast (Foundry), jq and curl. Usage: bash scripts/demo-preflight.sh [borrower]
# Default borrower is TEAM BORROWER-NEAR-LINE from team-wallets.json. Exit 0 = READY, 1 = NOT READY (reasons printed).
set -uo pipefail
cd "$(dirname "$0")/.."

RPC="${QIE_RPC_URL:-https://rpc5mainnet.qie.digital}"
APP="${KIN_APP_URL:-https://kinline-eta.vercel.app}"
VAULT=$(jq -r .kinVault deployments/mainnet.json)
FEED=0x3Bc617cF3A4Bb77003e4c556B87b13D556903D17
role_addr() { jq -r --arg r "$1" '.wallets[] | select(.role == $r) | .address' team-wallets.json; }
BORROWER="${1:-$(role_addr BORROWER-NEAR-LINE)}"
CALLER=$(role_addr CALLER)
fails=0
say() { printf '%-22s %s\n' "$1" "$2"; }
bad() { say "$1" "NO: $2"; fails=$((fails + 1)); }

chain=$(cast chain-id --rpc-url "$RPC" 2>/dev/null || echo "?")
[ "$chain" = "1990" ] && say "chain" "1990 ok ($RPC)" || bad "chain" "RPC answered chain id $chain"

preview=$(cast call "$VAULT" 'previewRescue(address)(uint256,uint256,uint256,uint256,bool)' "$BORROWER" --rpc-url "$RPC" 2>/dev/null | awk '{print $1}' | tr '\n' ' ')
read -r hf debt repaid tip allowed <<<"$preview"
if [ "${allowed:-}" = "true" ]; then say "rescue allowed" "yes: hf ${hf} debt ${debt} repay ${repaid} tip ${tip}"
else bad "rescue allowed" "previewRescue says ${allowed:-unreadable} for $BORROWER (hf ${hf:-?}, debt ${debt:-?}); re-arm first (docs/runbook)"; fi

if cast call "$VAULT" 'rescue(address)' "$BORROWER" --from "$CALLER" --rpc-url "$RPC" >/dev/null 2>&1; then say "dry run as caller" "passes"
else bad "dry run as caller" "eth_call of rescue from TEAM CALLER reverts"; fi

bal=$(cast balance "$CALLER" --ether --rpc-url "$RPC" 2>/dev/null || echo 0)
awk -v b="$bal" 'BEGIN { exit !(b + 0 >= 0.005) }' && say "caller gas" "$bal QIE" || bad "caller gas" "TEAM CALLER holds $bal QIE"
latest=$(cast nonce "$CALLER" --rpc-url "$RPC" 2>/dev/null); pending=$(cast nonce "$CALLER" --block pending --rpc-url "$RPC" 2>/dev/null)
[ "$latest" = "$pending" ] && say "caller nonce" "$latest, nothing stuck" || bad "caller nonce" "latest $latest vs pending $pending (a stuck transaction)"

updated=$(cast call "$FEED" 'latestRoundData()(uint80,int256,uint256,uint256,uint80)' --rpc-url "$RPC" 2>/dev/null | sed -n 4p | awk '{print $1}')
now=$(cast block latest --field timestamp --rpc-url "$RPC" 2>/dev/null)
[ -n "$updated" ] && [ -n "$now" ] && say "feed age" "$(( (now - updated) / 3600 )) h $(( (now - updated) % 3600 / 60 )) min (say this figure, do not read an old one)"

if command -v gh >/dev/null 2>&1; then
  state=$(gh api repos/{owner}/{repo}/actions/workflows/keeper-once.yml --jq .state 2>/dev/null || echo unknown)
  [ "$state" = "disabled_manually" ] && say "keeper job" "paused" || say "keeper job" "$state (unarmed, it cannot press; pause it during a take: gh workflow disable keeper-once.yml)"
fi

health=$(curl -s -m 15 "$APP/api/health")
[ "$(printf '%s' "$health" | jq -r .ok 2>/dev/null)" = "true" ] && say "live app" "ok, build $(printf '%s' "$health" | jq -r '.build // "?"' | cut -c1-7)" || bad "live app" "$APP/api/health did not answer ok"
head=$(git ls-remote origin HEAD 2>/dev/null | cut -c1-7)
[ -n "$head" ] && say "main head" "$head (a push to main redeploys the live app: do not push during a take)"

if [ "$fails" -eq 0 ]; then echo "READY"; exit 0; fi
echo "NOT READY ($fails)"; exit 1
