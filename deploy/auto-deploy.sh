#!/usr/bin/env bash
# 需求26：服务器轮询 content-latest，发现新镜像后重启并健康检查；失败自动回滚。
set -euo pipefail

APP_DIR="${APP_DIR:-/opt/yqmetals}"
cd "$APP_DIR"

mkdir -p logs deploy-state
LOG_FILE="$APP_DIR/logs/auto-deploy.log"
STATE_FILE="$APP_DIR/deploy-state/last-deploy.json"
SHA_FILE="$APP_DIR/deploy-state/deployed_sha"
LAST_TASK_FILE="$APP_DIR/deploy-state/last-content-task"

exec 9>"/tmp/yq-content-deploy.lock"
if ! flock -n 9; then
  echo "$(date '+%F %T') [skip] another deploy is running" >> "$LOG_FILE"
  exit 0
fi

log() { echo "$(date '+%F %T') $*" | tee -a "$LOG_FILE"; }

# shellcheck disable=SC1091
set -a; . "$APP_DIR/.env"; set +a
IMAGE="${DOCKER_IMAGE:-josephin2026/backend}"
RUNNING_IMAGE="$(docker inspect -f '{{.Image}}' yq_app 2>/dev/null || true)"

# 需求28 修复：代码发布（手动 docker compose pull latest）不会更新 deployed_sha，
# 导致之后的"内容重建"仍按旧 SHA 构建，把线上代码整体回滚。这里在每次轮询开始时，
# 如果当前运行的是代码发布镜像（没有 yq.rebuild.task-id 标签），就以镜像的 revision
# 标签为准同步 deployed_sha，保证内容重建始终基于当前线上代码。
RUNNING_REVISION="$(docker inspect -f '{{index .Config.Labels "org.opencontainers.image.revision"}}' yq_app 2>/dev/null || true)"
RUNNING_TASK="$(docker inspect -f '{{index .Config.Labels "yq.rebuild.task-id"}}' yq_app 2>/dev/null || true)"
CURRENT_SHA="$(cat "$SHA_FILE" 2>/dev/null || true)"
if [ -n "$RUNNING_REVISION" ] && [ "$RUNNING_REVISION" != "<no value>" ] \
   && { [ -z "$RUNNING_TASK" ] || [ "$RUNNING_TASK" = "<no value>" ]; } \
   && [ "$RUNNING_REVISION" != "$CURRENT_SHA" ]; then
  printf '%s\n' "$RUNNING_REVISION" > "$SHA_FILE"
  log "deployed_sha synced from running code image: ${CURRENT_SHA:-<empty>} -> $RUNNING_REVISION"
fi

if ! TAG=content-latest docker compose pull app >> "$LOG_FILE" 2>&1; then
  log "content-latest pull failed (tag may not exist yet); skip"
  exit 0
fi
NEW_IMAGE_ID="$(docker image inspect -f '{{.Id}}' "${IMAGE}:content-latest")"
TASK_ID="$(docker image inspect -f '{{index .Config.Labels "yq.rebuild.task-id"}}' "${IMAGE}:content-latest" 2>/dev/null || true)"
NEW_SHA="$(docker image inspect -f '{{index .Config.Labels "org.opencontainers.image.revision"}}' "${IMAGE}:content-latest" 2>/dev/null || true)"
if [ -z "$TASK_ID" ] || [ "$TASK_ID" = "<no value>" ]; then
  exit 0
fi
if [ -f "$LAST_TASK_FILE" ] && [ "$TASK_ID" = "$(cat "$LAST_TASK_FILE")" ]; then
  exit 0
fi

if [ -z "$NEW_SHA" ] || [ "$NEW_SHA" = "<no value>" ]; then
  NEW_SHA="$(git -C "$APP_DIR" rev-parse HEAD 2>/dev/null || true)"
fi

if [ -n "$RUNNING_IMAGE" ] && [ "$RUNNING_IMAGE" = "$NEW_IMAGE_ID" ]; then
  exit 0
fi

# 安全闸门：内容镜像必须基于当前线上代码 SHA 构建。SHA 不一致说明该镜像
# 是基于旧代码构建的，一旦部署会把线上代码回滚，直接拒绝并记账，避免静默退化。
DEPLOYED_SHA_NOW="$(cat "$SHA_FILE" 2>/dev/null || true)"
if [ -n "$NEW_SHA" ] && [ -n "$DEPLOYED_SHA_NOW" ] && [ "$NEW_SHA" != "$DEPLOYED_SHA_NOW" ]; then
  log "refused content image: image sha=$NEW_SHA != deployed_sha=$DEPLOYED_SHA_NOW (would roll back code)"
  printf '{"taskId":"%s","status":"FAILED","sha":"%s","error":"sha mismatch, refused to roll back code","time":"%s"}\n' \
    "${TASK_ID:-}" "${NEW_SHA:-}" "$(date -Iseconds)" > "$STATE_FILE"
  printf '%s\n' "$TASK_ID" > "$LAST_TASK_FILE"
  exit 1
fi

log "new content image detected: task=${TASK_ID:-none} sha=${NEW_SHA:-unknown}"
printf '{"taskId":"%s","status":"DEPLOYING","sha":"%s","time":"%s"}\n' \
  "${TASK_ID:-}" "${NEW_SHA:-}" "$(date -Iseconds)" > "$STATE_FILE"

rollback() {
  if [ -z "$RUNNING_IMAGE" ]; then
    log "rollback skipped: no previous image"
    return 1
  fi
  log "rolling back to previous image ${RUNNING_IMAGE}"
  docker tag "$RUNNING_IMAGE" "${IMAGE}:rollback" >/dev/null 2>&1 || true
  TAG=rollback docker compose up -d --force-recreate --no-deps app >> "$LOG_FILE" 2>&1 || true
}

if ! TAG=content-latest docker compose up -d --force-recreate --no-deps app >> "$LOG_FILE" 2>&1; then
  log "compose up failed"
  rollback || true
  printf '{"taskId":"%s","status":"FAILED","sha":"%s","error":"compose up failed","time":"%s"}\n' \
    "${TASK_ID:-}" "${NEW_SHA:-}" "$(date -Iseconds)" > "$STATE_FILE"
  exit 1
fi

HEALTH_OK=0
for _ in $(seq 1 30); do
  if curl -fsS --max-time 5 https://www.yqwiremesh.com/ >/dev/null 2>&1 \
     && curl -fsS --max-time 5 https://www.yqwiremesh.com/sitemap.xml >/dev/null 2>&1; then
    HEALTH_OK=1
    break
  fi
  sleep 2
done

if [ "$HEALTH_OK" != "1" ]; then
  log "health check failed"
  rollback || true
  printf '{"taskId":"%s","status":"FAILED","sha":"%s","error":"health check failed","time":"%s"}\n' \
    "${TASK_ID:-}" "${NEW_SHA:-}" "$(date -Iseconds)" > "$STATE_FILE"
  exit 1
fi

printf '%s\n' "${NEW_SHA:-}" > "$SHA_FILE"
printf '%s\n' "$TASK_ID" > "$LAST_TASK_FILE"
printf '{"taskId":"%s","status":"SUCCESS","sha":"%s","time":"%s"}\n' \
  "${TASK_ID:-}" "${NEW_SHA:-}" "$(date -Iseconds)" > "$STATE_FILE"
log "content deploy success: task=${TASK_ID:-none} sha=${NEW_SHA:-unknown}"

# 可选：Cloudflare 缓存清理。未配置则跳过。
if [ -n "${CF_API_TOKEN:-}" ] && [ -n "${CF_ZONE_ID:-}" ]; then
  curl -fsS -X POST "https://api.cloudflare.com/client/v4/zones/${CF_ZONE_ID}/purge_cache" \
    -H "Authorization: Bearer ${CF_API_TOKEN}" \
    -H "Content-Type: application/json" \
    --data '{"purge_everything":true}' >/dev/null 2>&1 \
    && log "cloudflare cache purged" || log "cloudflare purge failed (ignored)"
fi
