#!/bin/bash
# Wire 4.2c: every address and transaction hash cited in the judge-facing docs resolves on the explorer (page 200 and API v2 knows it).
# Read-only. Prints counts and every failing item.
ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
B=https://mainnet.qie.digital
FILES="$ROOT/PROOF.md $ROOT/JUDGE.md $ROOT/CLAIMS.md $ROOT/SUBMISSION_STATUS.md $ROOT/submission/proof.md $ROOT/deployments/mainnet.json $ROOT/team-wallets.json"
TXS=$(cat $FILES 2>/dev/null | grep -o -E '0x[0-9a-fA-F]{64}' | tr 'A-F' 'a-f' | sort -u)
ADDRS=$(cat $FILES 2>/dev/null | grep -o -E '0x[0-9a-fA-F]{40}\b' | tr 'A-F' 'a-f' | sort -u)
okT=0; badT=0; okA=0; badA=0
for h in $TXS; do
  code=$(curl -s -m 25 -o /dev/null -w '%{http_code}' "$B/tx/$h")
  api=$(curl -s -m 25 "$B/api/v2/transactions/$h" | jq -r '.status // .message // "none"')
  if [ "$code" = "200" ] && { [ "$api" = "ok" ] || [ "$api" = "error" ]; }; then okT=$((okT+1)); [ "$api" = "error" ] && echo "  note: $h status=error (a reverted tx cited)"; else badT=$((badT+1)); echo "  BAD tx $h page=$code api=$api"; fi
done
for a in $ADDRS; do
  code=$(curl -s -m 25 -o /dev/null -w '%{http_code}' "$B/address/$a")
  api=$(curl -s -m 25 "$B/api/v2/addresses/$a" | jq -r '.hash // .message // "none"')
  if [ "$code" = "200" ] && [ "$api" != "none" ] && [ "$api" != "Not found" ]; then okA=$((okA+1)); else badA=$((badA+1)); echo "  BAD address $a page=$code api=$api"; fi
done
echo "tx hashes cited: $(echo "$TXS" | wc -w | tr -d ' ') ok=$okT bad=$badT"
echo "addresses cited: $(echo "$ADDRS" | wc -w | tr -d ' ') ok=$okA bad=$badA"
