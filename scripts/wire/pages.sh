#!/bin/bash
# Wire 4.2b: landing-page and page-by-page check against a running local production server.
# Usage: pages.sh <port>. Checks status, visible text length, empty-state markers and a login wall. Read-only.
PORT=${1:?port}
BASE=http://127.0.0.1:$PORT
strip() { sed -e 's/<script[^>]*>[^<]*<\/script>//g' -e 's/<style[^>]*>[^<]*<\/style>//g' -e 's/<[^>]*>/ /g' | tr -s ' \n' ' '; }
for route in / /proof /census /demo /keeper /app /app/borrow /app/pledge /app/rescue /rescue/0x85dc8944ED69055938B61a5b6478045Dffca47dF /status-truth /nope; do
  code=$(curl -s -m 60 -o /tmp/pg.wire -w '%{http_code}' "$BASE$route")
  txt=$(strip </tmp/pg.wire)
  markers=$(echo "$txt" | grep -o -i -E 'Loading\.\.\.|No data|undefined|NaN|\[object|TODO|lorem' | sort -u | tr '\n' ',')
  printf "%-54s HTTP %s textlen=%s markers=[%s]\n" "$route" "$code" "${#txt}" "$markers"
done
echo "--- landing text (first 700 chars):"
curl -s -m 30 "$BASE/" | strip | cut -c1-700
echo
echo "--- login wall markers on landing: $(curl -s -m 30 "$BASE/" | grep -c -i -E 'sign in|log in|login')"
echo "--- /census text (first 500 chars):"
curl -s -m 60 "$BASE/census" | strip | cut -c1-500
echo
