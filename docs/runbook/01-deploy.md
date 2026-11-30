# 01 Deploy KinVault (S1)

KinVault is live: `0xedf560be4cd840f4cf1b31f980567e9ee9d67873` on QIE mainnet (chain 1990), source verified on the explorer. This runbook is how it was done and how to redo or check it. No key appears here; the deployer key lives in the gitignored env file one directory above the repo and is never printed.

## Preconditions
- Dami has confirmed the funds and the spend limit in chat, recorded in `HONESTY-LEDGER.md` (the script refuses otherwise).
- Deployer holds at least 0.02 QIE (the broadcast cost 0.002741 QIE).
- `cast chain-id --rpc-url https://rpc5mainnet.qie.digital` prints `1990`.

## Dry run, then broadcast
```bash
cd kinline   # the repository root
bash scripts/deploy-mainnet.sh                                   # dry run, sends nothing
rg -q 'Dami confirmed funds and spend limit' HONESTY-LEDGER.md && KIN_SPEND_CONFIRMED=yes bash scripts/deploy-mainnet.sh --broadcast 2>&1 | tail -14
```
The script writes `deployments/mainnet.json` (chainId, kinVault, deployTx, deployBlock, deployer, verified, explorer).

## Check, from the chain and the explorer (not from the script's word)
```bash
R=https://rpc5mainnet.qie.digital; A=$(jq -r .kinVault deployments/mainnet.json)
cast code $A --rpc-url $R | wc -c                                        # above 10000
curl -s https://mainnet.qie.digital/api/v2/smart-contracts/$A | jq '{is_verified, name, compiler_version, evm_version}'
```
Expected: code length 21693 characters, `is_verified` true, name KinVault, evm `paris`.

## If explorer verification fails (fallbacks in order)
1. Standard-json upload by API (this is the method that worked here, via_ir true, paris, optimizer 200):
   ```bash
   curl -s -X POST "https://mainnet.qie.digital/api/v2/smart-contracts/$A/verification/via/standard-input" --form-string 'compiler_version=v0.8.24+commit.e11b9ed9' --form-string 'license_type=mit' -F 'files[0]=@deployments/kinvault.standard-input.json'
   ```
   Wait 60 seconds, re-read `is_verified`.
2. The explorer web form, method "Solidity (Standard JSON input)", same JSON.
3. Flattened single file: `cd contracts && forge flatten src/KinVault.sol > ../deployments/KinVault.flat.sol` (optimizer runs 200, EVM paris).
4. If nothing works, state "verification attempted, explorer badge missing" everywhere (never "verified") and prove bytecode equality: `cast code $A` equals `forge inspect KinVault deployedBytecode`. Do not redeploy the same settings; it gives the same bytecode and the same failure.

## The `rec` helper (records a transaction in the proof file)
Defined in `scripts/ops/common.sh`. It appends label, hash, block and explorer link to `evidence/proof-txs.json`:
```bash
rec <label> <txhash>
```
Every mainnet send in this project was recorded this way; `submission/proof.md` is built from that file.
