#!/usr/bin/env bash
# Clean-room check: reproduce the build from a blank checkout, prove no key survived, run the offline gate,
# regenerate the headline evidence and diff it against the committed copy.
# Usage: bash scripts/clean-room.sh [repo-url-or-path]   (default: this repository's committed HEAD)
# Env: KIN_ENV_FILE (optional) a gitignored env file whose *PRIVATE_KEY values must not appear in the clone.
# Read only against chain 1990. No key is read into output and no transaction is sent.
set -euo pipefail
SRC="${1:-$(cd "$(dirname "$0")/.." && pwd)}"
WORK="$(mktemp -d)"
trap 'rm -rf "$WORK"' EXIT
git clone --quiet "$SRC" "$WORK/kinline"
cd "$WORK/kinline"
cp evidence/claims.json "$WORK/committed-claims.json"

echo "== secret scan (clone)"
if grep -rInE '(PRIVATE_KEY|SECRET)[A-Z_]*=0x[0-9a-fA-F]{64}' --exclude-dir=node_modules --exclude-dir=.git .; then
  echo "LEAK: a key assignment is in the tree"; exit 1
fi
if [ -n "${KIN_ENV_FILE:-}" ]; then
  KF="$(mktemp)"
  awk -F= '/PRIVATE_KEY/{print $2}' "$KIN_ENV_FILE" | sed '/^$/d' > "$KF"
  [ -s "$KF" ] || { echo "SCAN-INVALID: empty key file"; rm -P "$KF"; exit 1; }
  if grep -rIl -F -f "$KF" --exclude-dir=node_modules --exclude-dir=.git .; then rm -P "$KF"; echo "LEAK"; exit 1; fi
  rm -P "$KF"
fi
echo "CLEAN"

echo "== install and offline gate"
pnpm install --frozen-lockfile
bash scripts/verify.sh

echo "== regenerate evidence and diff the stable headline claims"
pnpm verify-claims
STABLE='["borrowers-ever","repays-total","repays-third-party","liquidations-ever","qwqie-cf"]'
pick() { jq -S --argjson s "$STABLE" '[.claims[] | select(.id as $i | $s | index($i)) | {id, value}] | sort_by(.id)' "$1"; }
if diff <(pick "$WORK/committed-claims.json") <(pick evidence/claims.json); then
  echo "NO-DRIFT (stable headline claims match the committed evidence)"
else
  echo "DRIFT: the chain moved or the committed evidence is stale; re-run pnpm verify-claims and re-read the headline"; exit 1
fi
echo "CLEAN-ROOM-OK"
