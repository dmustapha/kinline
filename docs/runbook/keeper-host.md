# Keeper host: proposal awaiting Dami's yes

Status: PROPOSAL. Nothing has been created. No `oci ... launch/create/update/delete` was run in Phase 4. The two existing VMs (`coldspot-web`, `leash-rescue`) belong to other projects and are not touched by anything below.

## 1. What the keeper needs

A process that wakes every 60 seconds, reads KinVault, and presses only `activate`, `rescue` or `release` (ARCHITECTURE.md section 5, ADR-017). It needs outbound HTTPS to the QIE RPC and nothing inbound except SSH for the team. About 150 MB of RAM and no disk beyond a log and a small state file.

## 2. Read-only findings (2026-11-29, region ca-toronto-1)

| Check | Command (read-only) | Result |
|---|---|---|
| Existing instances | `oci compute instance list --all` | `coldspot-web` and `leash-rescue`, both `VM.Standard.E2.1.Micro`, RUNNING. Both free AMD micro slots are used, so the keeper cannot go on a third micro. |
| A1 shape offered | `oci compute shape list` | `VM.Standard.A1.Flex` is listed for AD-1 (`ABHv:CA-TORONTO-1-AD-1`). |
| A1 OCPU quota | `oci limits resource-availability get --limit-name standard-a1-core-count` | available 2, used 0. |
| A1 memory quota | `... --limit-name standard-a1-memory-count` | available 12 GB, used 0. |
| Block storage | `... --service-name block-storage --limit-name total-storage-gb` | available 106 GB, used 94 GB (the Always-Free total is 200 GB). |
| Network | `oci network vcn list`, `subnet list`, `security-list list` | One VCN `10.0.0.0/16`, a public subnet `10.0.0.0/24` and a private subnet `10.0.1.0/24`. The default security list already opens 80, 443 and 3001 for the other projects. |
| Image | `oci compute image list --shape VM.Standard.A1.Flex` | Canonical Ubuntu 24.04 aarch64 (2026.11.05) is available. |

Not verifiable read-only: whether Toronto has A1 host capacity right now. That is only learned by a launch attempt ("Out of host capacity" is the common failure).

## 3. Proposed provisioning (needs Dami's explicit yes)

| Item | Value | Why |
|---|---|---|
| Shape | `VM.Standard.A1.Flex`, 1 OCPU, 6 GB RAM | Always-Free eligible, leaves 1 OCPU and 6 GB of the available quota for anything else. The keeper is idle almost always. |
| Region and AD | ca-toronto-1, AD-1 | Same as Dami's other VMs. |
| Image | Canonical Ubuntu 24.04 aarch64 | Node 22 through NodeSource works on aarch64. |
| Boot volume | 50 GB | Within the 106 GB left of the 200 GB free total. |
| Network | The existing VCN, public subnet, public IP, with its own network security group `kinline-keeper-nsg` | A separate NSG leaves the other projects' security list untouched. |
| Ports | Ingress TCP 22 only, from Dami's current public IP /32. No 80, 443 or 3001. Egress all. | The keeper serves nothing. |
| SSH | A new key pair made for this VM; the public key only goes to OCI | Never reuse the keys of the other VMs. |
| Display name | `kinline-keeper` | Distinct from the other two. |

Create command (NOT run, shown for approval):

```bash
oci compute instance launch --availability-domain ABHv:CA-TORONTO-1-AD-1 --compartment-id <tenancy> \
  --shape VM.Standard.A1.Flex --shape-config '{"ocpus":1,"memoryInGBs":6}' \
  --image-id <ubuntu-24.04-aarch64-ocid> --subnet-id <public-subnet-ocid> --nsg-ids '["<kinline-keeper-nsg-ocid>"]' \
  --assign-public-ip true --boot-volume-size-in-gbs 50 --display-name kinline-keeper \
  --ssh-authorized-keys-file <new-keeper-key>.pub
```

Cost: 0 under Always-Free. Check the tenancy is not a Pay-As-You-Go upgrade that bills on a shape or volume above the free allowance: 1 OCPU, 6 GB and 50 GB are all inside it.

## 4. Install and run (after the VM exists)

1. `git clone` the repo to `/opt/kinline` (repo goes public in Phase 5; until then `scp` a tarball).
2. `sudo bash /opt/kinline/deploy/keeper/install-keeper-vm.sh` creates the `kinline` user, installs Node 22 and pnpm, writes `/etc/kinline/keeper.env` (mode 640) with `KEEPER_ARMED=0`, installs `deploy/keeper/kinline-keeper.service` and the logrotate file.
3. Edit `/etc/kinline/keeper.env` on the VM: `KIN_VAULT_ADDRESS=0xedf560be4cd840f4cf1b31f980567e9ee9d67873`, `DEPLOY_BLOCK=12261151`, `KEEPER_PRIVATE_KEY=<the TEAM KEEPER key, pasted by hand on the VM, never through a chat or a commit>`.
4. `sudo systemctl start kinline-keeper`, then `bash /opt/kinline/scripts/keeper/healthcheck.sh`. Expected: `HEALTHY: keeper pid <n>, state fresh within 5 minutes`.
5. Healthcheck on a schedule, no inbound port needed: a root cron line `*/5 * * * * bash /opt/kinline/scripts/keeper/healthcheck.sh || systemctl restart kinline-keeper`.
6. Unit hardening already in the unit file: `NoNewPrivileges`, `ProtectSystem=full`, `ProtectHome`, write access only to `/opt/kinline/scripts/keeper`, `Restart=on-failure`.

## 5. Arming rule (Task 6.8 ordering)

The keeper has two modes, chosen only by `KEEPER_ARMED`:

| Value | Behaviour |
|---|---|
| unset, `0` or anything other than `1` | Read-only. Reads the snapshot, runs the `eth_call` simulation, logs `ACTING` then `DRY_RUN_OK ... WOULD PRESS`, and cannot send: the send path is skipped in code and covered by `scripts/keeper/keeper.stub.test.ts`. |
| `1` | Sends `activate`, `rescue`, `release` only. |

Procedure:

1. The live keeper stays at `KEEPER_ARMED=0` until the demo is recorded. The recorded rescue is pressed by a human (the Task 2.7 proof and the video), so an armed keeper must not race it.
2. After the recording: set `KEEPER_ARMED=1` in `/etc/kinline/keeper.env` (or the repo variable `KEEPER_ARMED` for the Actions fallback), `systemctl restart kinline-keeper`, confirm the START line shows `"armed":true`.
3. The first keeper-pressed action is proven in Task 6.8 (re-armed pledge activated by the keeper, not by hand).
4. To disarm at any time: set `KEEPER_ARMED=0` and restart. The keeper holds a few cents of gas, so the worst case of a bug is bounded by that balance plus the vault's own on-chain rules.

## 6. Decision tree (Task 4.3 decision point and Task 5.8)

```
Dami says yes to VM creation
  |
  +-- launch succeeds
  |     +-- ssh ... 'node -v && uname -m' shows v22 and aarch64 -> install, healthcheck HEALTHY -> VM is the keeper host (replaces tmux in Task 5.8)
  |     +-- a native module fails on ARM -> keep tmux keeper, use the Actions fallback, log it in LIMITATIONS.md
  |
  +-- "Out of host capacity" (A1 in Toronto is often full)
  |     +-- retry the launch a few times over the overnight window (the same command, nothing else changes)
  |     +-- still full -> Actions fallback (below)
  |
  +-- Dami says no or not yet -> Actions fallback (below)

Actions fallback (.github/workflows/keeper-once.yml, one pass every 5 minutes, best effort, may run late)
  needs the PUBLIC repo (Phase 5, Task 5.8): gh workflow enable keeper-once.yml,
  secret KEEPER_PRIVATE_KEY, variables KIN_VAULT_ADDRESS, DEPLOY_BLOCK, KEEPER_ARMED (leave unset or 0 until armed)
  verify: gh run list --workflow keeper-once.yml --limit 3

Last resort: tmux keeper on Dami's Mac (kill: tmux kill-session -t kinline-keeper). It dies when the laptop sleeps.
  Disclose in LIMITATIONS.md: the keeper runs on a team host through Dec 5; anyone can press Rescue.
```

Both hosts are safe together: every pass re-reads chain state, the single-instance lock stops two keepers on one host, and a second press of an already-done action reverts in the `eth_call` simulation.

## 7. Awaiting

Dami's yes (or no) on section 3. Until then the keeper host is undecided and Phase 4 gate item "VM or Actions plan decided and recorded" is satisfied by this document: default = Actions fallback if no yes, VM if yes.
