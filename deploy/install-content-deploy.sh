#!/usr/bin/env bash
# 在生产服务器 /opt/yqmetals 下执行一次：
#   bash deploy/install-content-deploy.sh
set -euo pipefail
APP_DIR="${APP_DIR:-/opt/yqmetals}"
cd "$APP_DIR"

mkdir -p deploy-state logs
chmod +x deploy/auto-deploy.sh
# 首次 bind-mount 目录可能由 root 创建，先归回当前用户，避免写 deployed_sha 失败。
if [ ! -w deploy-state ]; then
  sudo chown -R "$(id -un):$(id -gn)" deploy-state
fi

# 初始化当前线上 SHA，避免第一次内容重建因缺少 deployed_sha 被拒绝。
if [ ! -s deploy-state/deployed_sha ]; then
  SHA="$(docker inspect -f '{{index .Config.Labels "org.opencontainers.image.revision"}}' yq_app 2>/dev/null || true)"
  if [ -z "$SHA" ] || [ "$SHA" = "<no value>" ]; then
    SHA="$(git -C "$APP_DIR" rev-parse HEAD 2>/dev/null || true)"
  fi
  printf '%s\n' "$SHA" > deploy-state/deployed_sha
fi

sudo cp deploy/yq-content-deploy.service /etc/systemd/system/
sudo cp deploy/yq-content-deploy.timer /etc/systemd/system/
sudo systemctl daemon-reload
sudo systemctl enable --now yq-content-deploy.timer
systemctl list-timers yq-content-deploy.timer --no-pager || true
