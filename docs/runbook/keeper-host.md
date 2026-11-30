# Keeper host

Status at submission (2026-11-30): **no always-on host; the keeper runs unarmed as a scheduled GitHub Actions job.**

## 1. What the keeper needs

A process that wakes on a schedule, reads KinVault, and presses only `activate`, `rescue` or `release`. It needs outbound HTTPS to the QIE RPC and nothing inbound. About 150 MB of RAM, a log and a small state file that is only a re-scan cache.

## 2. What exists today

| Host | State |
|---|---|
| Free Always-Free ARM VM (systemd unit in `deploy/keeper/`) | Not running. The launch attempts failed with "Out of host capacity" and the retry was paused. The isolated subnet and security list made for it allow SSH only from one address and are unused. |
| GitHub Actions `keeper-once.yml` | Scheduled; at submission only a manual dispatch run is on record. One pass every 5 minutes when GitHub runs the schedule (GitHub's scheduler is best effort, so a pass can be late). `KEEPER_ARMED` is unset, so the pass is read-only: it reads the vault, dry-runs any action with `eth_call`, logs `WOULD PRESS` at most, and never sends. The `KEEPER_PRIVATE_KEY` secret is a throwaway key with no funds, so even an armed pass could not pay gas. |

Anyone can press Rescue on any eligible loan from the web app or with `cast send`; that never depends on the keeper.

## 3. Arming rule

| `KEEPER_ARMED` | Behaviour |
|---|---|
| unset, `0` or anything other than `1` | Read-only. Logs `DRY_RUN_OK ... WOULD PRESS` and cannot send (the send path is skipped in code and covered by `scripts/keeper/keeper.stub.test.ts`). |
| `1` | Sends `activate`, `rescue`, `release` only. |

Procedure (team only, after the demo is recorded):

1. Replace the throwaway key with the funded TEAM keeper key: `gh secret set KEEPER_PRIVATE_KEY --repo dmustapha/kinline` and paste the key at the prompt (never on the command line, never in a chat).
2. `gh variable set KEEPER_ARMED --body 1 --repo dmustapha/kinline`.
3. Watch one run: `gh run list --workflow keeper-once.yml --limit 3` and `gh run view <id> --log | grep START` shows `"armed":true`.
4. To disarm: `gh variable delete KEEPER_ARMED --repo dmustapha/kinline`.

The keeper holds a few cents of gas, so the worst case of a bug is bounded by that balance plus the vault's own on-chain rules.

## 4. Moving to a VM later

1. Create a small ARM VM (Ubuntu 24.04, 1 OCPU, 6 GB), SSH only from your own address.
2. `sudo git clone https://github.com/dmustapha/kinline /opt/kinline && sudo bash /opt/kinline/deploy/keeper/install-keeper-vm.sh`.
3. Edit `/etc/kinline/keeper.env` on the VM: `KIN_VAULT_ADDRESS=0xedf560be4cd840f4cf1b31f980567e9ee9d67873`, `DEPLOY_BLOCK=12261151`, `KEEPER_PRIVATE_KEY=<pasted by hand on the VM>`, `KEEPER_ARMED=0`.
4. `sudo systemctl enable --now kinline-keeper`, then `bash /opt/kinline/scripts/keeper/healthcheck.sh` prints `HEALTHY`.
5. Both hosts can run together: every pass re-reads chain state, a single-instance lock stops two keepers on one host, and a second press of an already-done action reverts in the dry run.
