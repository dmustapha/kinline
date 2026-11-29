#!/usr/bin/env bash
# The generated PROOF.md template writes em-dashes. Run this after every regeneration of PROOF.md (house rule: no
# em-dash or en-dash in shipped text). Guarded by web/test/debug-p2-copy-guard.test.ts.
set -euo pipefail
cd "$(dirname "$0")/.."
sed -i.bak $'s/\xe2\x80\x94/-/g; s/\xe2\x80\x93/-/g' PROOF.md
rm -f PROOF.md.bak
echo "PROOF.md dashes left: $(LC_ALL=C grep -c $'\xe2\x80[\x93\x94]' PROOF.md || true)"
