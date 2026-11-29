#!/bin/bash
# Wire DH-5: independent proof that the verified source equals the deployed bytecode, outside the 61 immutable slots.
# Compiles deployments/kinvault.standard-input.json with solc 0.8.24 (the exact compiler the explorer lists), reads the
# deployed runtime bytecode over RPC, and diffs them everywhere except the immutable slots solc reports.
# Read-only. Prints MATCH-OUTSIDE-IMMUTABLES on success.   Needs: solc 0.8.24 (svm), cast, jq, python3.
set -euo pipefail
ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
SOLC="${SOLC:-$HOME/Library/Application Support/svm/0.8.24/solc-0.8.24}"
RPC=${QIE_RPC_URL:-https://rpc5mainnet.qie.digital}
ADDR=$(jq -r .kinVault "$ROOT/deployments/mainnet.json")
TMP=$(mktemp -d); trap 'rm -rf "$TMP"' EXIT
jq '.settings.outputSelection={"*":{"*":["evm.deployedBytecode.object","evm.deployedBytecode.immutableReferences"]}}' "$ROOT/deployments/kinvault.standard-input.json" | "$SOLC" --standard-json >"$TMP/out.json"
cast code "$ADDR" --rpc-url "$RPC" | sed 's/^0x//' >"$TMP/chain.hex"
python3 - "$TMP" <<'EOF'
import json, sys
t = sys.argv[1]
c = json.load(open(t + "/out.json"))["contracts"]["src/KinVault.sol"]["KinVault"]["evm"]["deployedBytecode"]
a = c["object"].strip(); b = open(t + "/chain.hex").read().strip()
spans = [(r["start"] * 2, (r["start"] + r["length"]) * 2) for v in c["immutableReferences"].values() for r in v]
diff = [i for i in range(min(len(a), len(b))) if a[i] != b[i]]
outside = [i for i in diff if not any(s <= i < e for s, e in spans)]
print(f"compiled length {len(a)} chain length {len(b)} immutable slots {len(spans)} differing chars {len(diff)} outside slots {len(outside)}")
print("MATCH-OUTSIDE-IMMUTABLES" if len(a) == len(b) and not outside else "MISMATCH")
sys.exit(0 if len(a) == len(b) and not outside else 1)
EOF
