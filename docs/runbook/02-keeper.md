# 02 Keeper (S4 local, S4b free VM or scheduled job)

The keeper wakes every 60 seconds, reads KinVault, and presses only `activate`, `rescue` or `release`. It needs outbound HTTPS to the QIE RPC and holds gas dust only (0.05 QIE). The host proposal is in `keeper-host.md` (still a proposal; nothing has been created).

## S4 Local, under tmux
Long-running by design. Start, check, and kill:
```bash
cd kinline   # the repository root
pnpm --filter @kinline/keeper dry                         # dry mode: reads and decides, never sends
tmux new -d -s kinline-keeper -c "$PWD" 'pnpm keeper'
sleep 70; bash scripts/keeper/healthcheck.sh              # HEALTHY: keeper pid <n>, state fresh within 5 minutes
tmux kill-session -t kinline-keeper                       # stop
```
The key (`KEEPER_PRIVATE_KEY`) goes in the gitignored `scripts/keeper/.env` (mode 600). Never print it.

Warning: a live keeper rescues any active pledge whose preview says allowed. Pause every keeper before staging a demo position (see `05-demo.md`).

## S4b Free VM (systemd)
Files: `deploy/keeper/kinline-keeper.service`, `deploy/keeper/kinline-keeper.logrotate`, `deploy/keeper/install-keeper-vm.sh`.
```bash
sudo git clone <repo> /opt/kinline
sudo bash /opt/kinline/deploy/keeper/install-keeper-vm.sh
sudo $EDITOR /etc/kinline/keeper.env      # KEEPER_PRIVATE_KEY, KIN_VAULT_ADDRESS, DEPLOY_BLOCK, KEEPER_ARMED (0 read-only, 1 may send)
sudo systemctl enable --now kinline-keeper
sudo systemctl status kinline-keeper --no-pager
```
Arm it (`KEEPER_ARMED=1`) only after the demo is recorded.

## S4b fallback: scheduled job
`.github/workflows/keeper-once.yml` runs one pass every 5 minutes (best effort; a pass can be late, overlapping runs are harmless because every pass re-reads chain state).
```bash
gh workflow run keeper-once.yml        # one manual pass
gh workflow disable keeper-once.yml    # pause
gh workflow enable keeper-once.yml     # resume
```
Needs the repo secret `KEEPER_PRIVATE_KEY` and repo variables `KIN_VAULT_ADDRESS`, `DEPLOY_BLOCK`. `KEEPER_ARMED` stays unset (read-only) until the demo is recorded.

## Honest scope
The keeper is unarmed: a scheduled read-only job watches pledges and presses nothing. Anyone can press Rescue by hand. The feed is stale; the guard accepts it only because the pool price corroborates it.

## RPC nodes
The keeper reads and sends through a list of nodes. Unset `QIE_RPC_URL` (or set it to an official node) and it uses rpc5, rpc1 and rpc2 in order; set `QIE_RPC_URLS=a,b,c` to choose the exact list. A non-official URL (a local stub or a fork) is used alone and never fails over to mainnet. The START log line prints `rpcNodes`.
