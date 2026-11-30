#!/usr/bin/env bash
set -euo pipefail
. "$(dirname "${BASH_SOURCE[0]}")/common.sh"
rec seed-wrap 0x2a0bc0aaf167c4af855f0b272f8ed869cadcf74e6c1c867aa1a250b388e4393d
rec seed-approve 0xf76faa3c456fd409c2a301d1224227312978912e1a3b9e7cb22b90946107aa29
rec seed-supply 0x456844124b65983272b9255d4eaf3c3c610d88387fc6780e47b4ff4147abb3aa
rec seed-enter 0xddee804b304444d7976bda57567484b814c634734bcf7b4c78a95a4b76f76c95
rec seed-borrow 0x18fd4d6b5fddd8ab1761fb71c3ee994d44c3943f6b8bb2b1166f4b821f5b011d
ts=$(date -u +%FT%TZ)
jq --arg t "$ts" '. + [{label:"team-a-armed-at",at:$t,note:"near-line position built; aging rule starts here"}]' evidence/proof-txs.json > .p.tmp && mv .p.tmp evidence/proof-txs.json
ledger seed-team-a-3qie "n/a" "$TEAM_A_ADDRESS" "QIELend qWQIE (collateral) + gas" 0 0 "Task 2.3 internal TEAM-A spend, no deployer outflow"
jq 'length' evidence/proof-txs.json; echo $ts
