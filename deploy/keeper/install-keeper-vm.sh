#!/usr/bin/env bash
# File: deploy/keeper/install-keeper-vm.sh
# One-shot installer for the keeper on a fresh free Linux VM (Debian or Ubuntu, for example Oracle Always-Free).
# Run as root after cloning the repo to /opt/kinline. It never writes a key: you paste the key into the env file yourself.
# Usage: sudo bash /opt/kinline/deploy/keeper/install-keeper-vm.sh
set -euo pipefail
[ "$(id -u)" -eq 0 ] || { echo "run as root"; exit 1; }
APP=/opt/kinline
[ -d "$APP" ] || { echo "clone the repo to $APP first"; exit 1; }

id kinline >/dev/null 2>&1 || useradd --system --home "$APP" --shell /usr/sbin/nologin kinline
command -v node >/dev/null || { curl -fsSL https://deb.nodesource.com/setup_22.x | bash - && apt-get install -y nodejs; }
command -v pnpm >/dev/null || npm install -g pnpm@10.0.0

install -d -m 750 -o root -g kinline /etc/kinline
if [ ! -f /etc/kinline/keeper.env ]; then
  cat > /etc/kinline/keeper.env <<'ENVEOF'
QIE_RPC_URL=https://rpc5mainnet.qie.digital
KIN_VAULT_ADDRESS=
DEPLOY_BLOCK=
KEEPER_PRIVATE_KEY=
POLL_SECONDS=60
# Read-only until Dami arms it after the demo recording (Task 6.8). Set to 1 to let the keeper send.
KEEPER_ARMED=0
ENVEOF
  chmod 640 /etc/kinline/keeper.env
  chown root:kinline /etc/kinline/keeper.env
  echo "Edit /etc/kinline/keeper.env now: set KIN_VAULT_ADDRESS, DEPLOY_BLOCK and KEEPER_PRIVATE_KEY (a fresh gas-dust key, about 0.05 QIE)."
fi

chown -R kinline:kinline "$APP"
(cd "$APP" && sudo -u kinline pnpm install --frozen-lockfile)
install -m 644 "$APP/deploy/keeper/kinline-keeper.service" /etc/systemd/system/kinline-keeper.service
install -m 644 "$APP/deploy/keeper/kinline-keeper.logrotate" /etc/logrotate.d/kinline-keeper
systemctl daemon-reload
systemctl enable kinline-keeper
echo "Installed. After the env file is filled: systemctl start kinline-keeper && bash $APP/scripts/keeper/healthcheck.sh"
