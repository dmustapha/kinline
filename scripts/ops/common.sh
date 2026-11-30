#!/usr/bin/env bash
# Shared shell setup for Phase 2 ops scripts (PLAN.md Phase 2 header). Loads keys from gitignored env files, never echoes them.
cd "$(dirname "${BASH_SOURCE[0]}")/../.." && ROOT=$PWD || exit 1
set -a; . "${KIN_SECRETS_DIR:-$ROOT/..}/.env"; [ -f "${KIN_SECRETS_DIR:-$ROOT/..}/.env.team" ] && . "${KIN_SECRETS_DIR:-$ROOT/..}/.env.team"; set +a
export R=https://rpc5mainnet.qie.digital V=$(jq -r .kinVault deployments/mainnet.json)
export QUSDC=0x3F43DA82eC9A4f5285F10FaF1F26EcA7319E5DA5 QQ=0x3EcD3b3fa22Cc251301BA78F4Ba014f78B6FE542 QW=0x25A9bD97C90161A622a75A4Fd87ea0e7507324CA
export COMP=0x69a31E3D361C69B37463aa67Ef93067dC760fBD4 ROUTER=0x08cd2e72e156D8563B4351eb4065C262A9f553Ef WQIE=0x0087904D95BEe9E5F24dc8852804b547981A9139
START_BAL=10.829696

rec() { jq --arg l "$1" --arg t "$2" --argjson b "$(cast receipt "$2" blockNumber --rpc-url $R)" '. + [{label:$l,tx:$t,block:$b,explorer:("https://mainnet.qie.digital/tx/"+$t)}]' evidence/proof-txs.json > .p.tmp && mv .p.tmp evidence/proof-txs.json; }

# ledger LABEL TX FROM TO QIE_OUT QUSDC_OUT NOTE
ledger() { [ -f evidence/spend-ledger.json ] || echo '[]' > evidence/spend-ledger.json
  jq --arg ts "$(date -u +%FT%TZ)" --arg l "$1" --arg t "$2" --arg f "$3" --arg to "$4" --arg q "$5" --arg u "$6" --arg n "$7" '. + [{ts:$ts,label:$l,tx:$t,from:$f,to:$to,qieOut:$q,qusdcOut:$u,note:$n}]' evidence/spend-ledger.json > .l.tmp && mv .l.tmp evidence/spend-ledger.json; }

# bal: prints deployer balance and cumulative outflow; aborts (exit 9) at the hard stop, warns at the alert
bal() { local b o; b=$(cast balance "$DEPLOYER_ADDRESS" --rpc-url $R | xargs cast from-wei); o=$(echo "$START_BAL - $b" | bc -l)
  printf 'deployer_balance=%s cumulative_outflow=%.6f\n' "$b" "$o"
  if [ "$(echo "$o > 7.5" | bc -l)" = 1 ]; then echo "HARD STOP crossed"; exit 9; fi
  if [ "$(echo "$o > 6.6" | bc -l)" = 1 ]; then echo "ALERT threshold crossed"; exit 8; fi; }
