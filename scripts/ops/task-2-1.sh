#!/usr/bin/env bash
# Task 2.1: generate TEAM keys, three verified backups, register labelled addresses. Prints no key.
set -euo pipefail
cd "$(dirname "${BASH_SOURCE[0]}")/../.." && ROOT=$PWD
T="${KIN_SECRETS_DIR:-$ROOT/..}/.env.team"
if [ -s "$T" ]; then echo "env.team already exists; refusing to regenerate"; exit 1; fi
umask 077; : > "$T"
for n in TEAM_A TEAM_B TEAM_R1 TEAM_R2 TEAM_CALLER KEEPER DUST; do
  w=$(cast wallet new --json)
  printf '%s_PRIVATE_KEY=%s\n%s_ADDRESS=%s\n' $n "$(echo "$w" | jq -r '.[0].private_key')" $n "$(echo "$w" | jq -r '.[0].address')" >> "$T"
done
echo "addresses: $(grep -c '_ADDRESS=0x' "$T")"
cp "$T" ~/.qie-hack-backup/team.env && chmod 600 ~/.qie-hack-backup/team.env
security add-generic-password -a kinline -s kinline-team-env -w "$(base64 < "$T")" -U
echo "distinct file hashes: $(shasum -a 256 "$T" ~/.qie-hack-backup/team.env | awk '{print $1}' | uniq | wc -l)"
echo "file hash:     $(shasum -a 256 "$T" | awk '{print $1}')"
echo "keychain hash: $(security find-generic-password -a kinline -s kinline-team-env -w | base64 -D | shasum -a 256 | awk '{print $1}')"
for pair in "TEAM_A:BORROWER-NEAR-LINE" "TEAM_B:BORROWER-LIVE" "TEAM_R1:RELATIVE-QUSDC" "TEAM_R2:RELATIVE-QIE" "TEAM_CALLER:CALLER" "KEEPER:KEEPER" "DUST:DUST-DRIP"; do
  n=${pair%%:*}; role=${pair##*:}; a=$(grep "^${n}_ADDRESS=" "$T" | cut -d= -f2)
  jq --arg a "$a" --arg r "$role" --arg l "TEAM $role" '.wallets += [{address:$a,role:$r,label:$l,fundingTx:null}]' team-wallets.json > .tw.tmp && mv .tw.tmp team-wallets.json
  echo "$n $a"
done
echo "wallets: $(jq '.wallets|length' team-wallets.json)"
[ -f evidence/proof-txs.json ] || echo '[]' > evidence/proof-txs.json
[ -f evidence/spend-ledger.json ] || echo '[]' > evidence/spend-ledger.json
