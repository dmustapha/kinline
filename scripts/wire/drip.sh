#!/bin/bash
# Wire DH-2: the ONE real capped drip, through the real /api/dust route of a local production server.
# - the dust key is loaded INSIDE this script (and inside serve.sh for the server); nothing prints it
# - the recipient is a freshly generated DISPOSABLE address that is not in team-wallets.json; its key is never stored
# - refusal probes first (no chain write), then the single drip, then the proofs
# Usage: drip.sh <port>      (server must already be running with the dust key: serve.sh start <port> with-dust-key)
set -uo pipefail
ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
PORT=${1:?port}
P=http://127.0.0.1:$PORT
RPC=https://rpc5mainnet.qie.digital
OUT=$ROOT/wire-results/drip.txt
: >"$OUT"
say() { echo "$*" | tee -a "$OUT"; }
N=0
# each probe gets its own caller key (x-real-ip) so the per-caller limiter does not mask the drip rules; the limiter has its own probe below
post() { N=$((N+1)); curl -s -m 60 -w ' HTTP %{http_code}' -X POST "$P/api/dust" -H 'content-type: application/json' -H "x-real-ip: 10.77.$RANDOM.$RANDOM" -d "$1"; }

. "${KIN_SECRETS_DIR:-$ROOT/..}/.env.team"
DUST_ADDR=$DUST_ADDRESS
bal() { cast balance "$1" --rpc-url $RPC; }

say "== server health (dustConfigured must be true)"
say "$(curl -s -m 20 $P/api/health | jq -c '{ok,dustConfigured}')"

say "== rate limiter (no chain write): same caller x-real-ip 10.88.0.1, 7 bad-body requests, limit 5 per minute"
for i in 1 2 3 4 5 6 7; do say "  try $i: $(curl -s -m 30 -w ' HTTP %{http_code}' -X POST "$P/api/dust" -H 'content-type: application/json' -H 'x-real-ip: 10.88.0.1' -d '{}')"; done
say "== refusal probes (no chain write)"
say "invalid address:        $(post '{"address":"0x12"}')"
say "bad checksum:           $(post '{"address":"0x8CdA928514D6F03A2F3B6d0c592bd45C92218301"}')"
say "no body field:          $(post '{}')"
say "TEAM address (deployer):$(post '{"address":"0xc4Bd90e6b3F7ba72579C708a5c2AA08b28ed034D"}')"
say "TEAM address (dust):    $(post "{\"address\":\"$DUST_ADDR\"}")"
say "contract (QUSDC):       $(post '{"address":"0x3F43DA82eC9A4f5285F10FaF1F26EcA7319E5DA5"}')"
say "already has gas (borrower with balance, non-TEAM): $(post '{"address":"0x8CdA928514D6F03A2F3B6d0c592bd45C92218300"}')"
say "zero address:           $(post '{"address":"0x0000000000000000000000000000000000000000"}')"

say "== disposable recipient"
NEW=$(cast wallet new --json)
RECIP=$(echo "$NEW" | jq -r '.[0].address')
unset NEW
if jq -e --arg a "$RECIP" '.wallets[]|select(.address|ascii_downcase==($a|ascii_downcase))' "$ROOT/team-wallets.json" >/dev/null; then say "recipient is in team-wallets.json, abort"; exit 3; fi
say "recipient (disposable, key discarded, NOT in team-wallets.json): $RECIP"
say "recipient balance before: $(bal "$RECIP") wei"
DUST_BEFORE=$(bal "$DUST_ADDR")
say "dust balance before: $DUST_BEFORE wei"

say "== THE DRIP (single chain write)"
RESP=$(post "{\"address\":\"$RECIP\"}")
say "response: $RESP"
HASH=$(echo "${RESP% HTTP*}" | jq -r '.txHash // empty')
if [ -z "$HASH" ]; then say "no tx hash in the response, stopping"; exit 4; fi
say "txHash: $HASH"
sleep 12
say "receipt: $(cast receipt "$HASH" --rpc-url $RPC --json | jq -c '{status,blockNumber,from,to,gasUsed}')"
say "tx value wei: $(cast tx "$HASH" value --rpc-url $RPC)  (0.03 QIE = 30000000000000000)"
say "recipient balance after: $(bal "$RECIP") wei"
say "dust balance after: $(bal "$DUST_ADDR") wei (before $DUST_BEFORE)"
say "response contains the key? $(if echo "$RESP" | grep -qiF "${DUST_PRIVATE_KEY#0x}"; then echo YES-LEAK; else echo no; fi)"
say "server log contains the key? $(if grep -qiF "${DUST_PRIVATE_KEY#0x}" ${KIN_SCRATCH:-${TMPDIR:-/tmp}}/wire/server.log; then echo YES-LEAK; else echo no; fi)"

say "== second request to the same address (same server instance)"
say "second: $(post "{\"address\":\"$RECIP\"}")"
sleep 3
say "second again after 3s: $(post "{\"address\":\"$RECIP\"}")"
say "recipient balance still: $(bal "$RECIP") wei"
say "dust nonce latest: $(cast nonce "$DUST_ADDR" --rpc-url $RPC) (must be 1: exactly one send)"
echo "$RECIP" >"$ROOT/wire-results/drip-recipient.txt"
echo "$HASH" >"$ROOT/wire-results/drip-tx.txt"
