#!/usr/bin/env bash
# Rebuild LicitaAi (Nest API / worker / scheduler + Next.js web) and optionally restart local processes.
#
# Usage:
#   ./ops/rebuild.sh                 # build nest + restart api/web/worker/scheduler
#   ./ops/rebuild.sh api             # build API only + restart API
#   ./ops/rebuild.sh web             # restart web (dev); add --prod for next build
#   ./ops/rebuild.sh nest            # build api+worker+scheduler
#   ./ops/rebuild.sh worker          # build worker + restart worker
#   ./ops/rebuild.sh scheduler       # build scheduler + restart scheduler
#   ./ops/rebuild.sh all --no-restart
#   ./ops/rebuild.sh all --prod      # also run next build (production)
#   ./ops/rebuild.sh restart         # restart without rebuild
#   ./ops/rebuild.sh status          # show ports / PIDs
#
# Env overrides:
#   API_PORT=3050  WEB_PORT=3001  API_URL=http://127.0.0.1:3050/v1
#   NEXT_PUBLIC_API_URL=https://api-licitacao.muttercorp.com.br/v1
#   NEST_WORKER_ROLES=sync,outbox,rag,alerts  (default *)
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
cd "$ROOT"

RUN_DIR="${ROOT}/ops/.run"
LOG_DIR="${ROOT}/ops/.run/logs"
mkdir -p "$RUN_DIR" "$LOG_DIR"

API_PORT="${API_PORT:-3050}"
WEB_PORT="${WEB_PORT:-3001}"
NODE_ENV="${NODE_ENV:-development}"

# Nest monorepo emits: dist/apps/<app>/apps/<app>/src/main.js
resolve_entry() {
  local app="$1"
  local candidates=(
    "${ROOT}/dist/apps/${app}/apps/${app}/src/main.js"
    "${ROOT}/dist/apps/${app}/main.js"
  )
  local c
  for c in "${candidates[@]}"; do
    if [[ -f "$c" ]]; then
      echo "$c"
      return 0
    fi
  done
  return 1
}

resolve_api_entry() { resolve_entry api; }

kill_pidfile() {
  local name="$1"
  local pidfile="${RUN_DIR}/${name}.pid"
  if [[ -f "$pidfile" ]]; then
    local pid
    pid="$(cat "$pidfile" 2>/dev/null || true)"
    if [[ -n "${pid:-}" ]] && kill -0 "$pid" 2>/dev/null; then
      log "Stopping ${name} PID ${pid}"
      kill "$pid" 2>/dev/null || true
      sleep 1
      kill -9 "$pid" 2>/dev/null || true
    fi
    rm -f "$pidfile"
  fi
}

log() { printf '==> %s\n' "$*"; }
warn() { printf '!!  %s\n' "$*" >&2; }

load_env() {
  if [[ -f "${ROOT}/.env" ]]; then
    set -a
    # shellcheck disable=SC1091
    source "${ROOT}/.env"
    set +a
  fi
  export PORT="$API_PORT"
  export NODE_ENV
  export API_URL="${API_URL:-http://127.0.0.1:${API_PORT}/v1}"
  export NEXT_PUBLIC_API_URL="${NEXT_PUBLIC_API_URL:-http://127.0.0.1:${API_PORT}/v1}"
}

pids_on_port() {
  local port="$1"
  ss -ltnp 2>/dev/null | awk -v p=":${port}" '$4 ~ p"$" {
    if (match($0, /pid=[0-9]+/)) {
      print substr($0, RSTART+4, RLENGTH-4)
    }
  }' | sort -u
}

kill_port() {
  local port="$1"
  local pid
  for pid in $(pids_on_port "$port"); do
    log "Stopping PID ${pid} on :${port}"
    kill "$pid" 2>/dev/null || true
  done
  # brief wait + force if needed
  sleep 1
  for pid in $(pids_on_port "$port"); do
    warn "Force kill PID ${pid} on :${port}"
    kill -9 "$pid" 2>/dev/null || true
  done
}

wait_http() {
  local url="$1"
  local expect="${2:-200}"
  local i code
  for i in $(seq 1 40); do
    code="$(curl -s -o /dev/null -w '%{http_code}' --max-time 2 "$url" || true)"
    if [[ "$code" == "$expect" || "$code" == "200" || "$code" == "304" ]]; then
      log "Ready ${url} (HTTP ${code})"
      return 0
    fi
    sleep 1
  done
  warn "Timeout waiting for ${url} (last HTTP ${code:-000})"
  return 1
}

cmd_status() {
  load_env
  echo "ROOT=${ROOT}"
  echo "API_PORT=${API_PORT} WEB_PORT=${WEB_PORT}"
  echo "API_URL=${API_URL}"
  echo "NEXT_PUBLIC_API_URL=${NEXT_PUBLIC_API_URL}"
  if entry="$(resolve_api_entry)"; then
    echo "API_ENTRY=${entry}"
  else
    echo "API_ENTRY=(not built)"
  fi
  echo "--- listeners ---"
  ss -ltnp 2>/dev/null | grep -E ":${API_PORT}|:${WEB_PORT}" || echo "(none)"
  echo "--- health ---"
  curl -s -o /dev/null -w "docs:%{http_code}\n" --max-time 2 "http://127.0.0.1:${API_PORT}/docs" || true
  curl -s -o /dev/null -w "web:%{http_code}\n" --max-time 2 "http://127.0.0.1:${WEB_PORT}/login" || true
}

build_api() {
  log "Building Nest API"
  npm run build:api
}

build_nest() {
  log "Building Nest api + worker + scheduler"
  npm run build
}

build_web() {
  # Production next build is optional — local restart uses `next dev`.
  # NODE_ENV=development from .env breaks `next build`; force production for the build step.
  log "Building Next.js web (production)"
  (
    export NODE_ENV=production
    npm run build:web
  )
}

start_api() {
  load_env
  local entry
  entry="$(resolve_api_entry)" || {
    warn "API entry not found — run build first"
    return 1
  }
  kill_port "$API_PORT"
  log "Starting API on :${API_PORT} → ${entry}"
  nohup env PORT="$API_PORT" NODE_ENV="$NODE_ENV" \
    node --enable-source-maps "$entry" \
    >"${LOG_DIR}/api.log" 2>&1 &
  echo $! >"${RUN_DIR}/api.pid"
  wait_http "http://127.0.0.1:${API_PORT}/docs" || {
    warn "API failed to become ready — last log lines:"
    tail -n 40 "${LOG_DIR}/api.log" || true
    return 1
  }
}

start_web() {
  load_env
  kill_port "$WEB_PORT"

  local standalone="${ROOT}/apps/web/.next/standalone/apps/web/server.js"
  if [[ -f "$standalone" ]]; then
    log "Starting Next.js web (standalone prod) on :${WEB_PORT}"
    # standalone expects static/public next to server.js
    local stand_dir
    stand_dir="$(dirname "$standalone")"
    mkdir -p "${stand_dir}/.next"
    rsync -a --delete "${ROOT}/apps/web/.next/static/" "${stand_dir}/.next/static/" 2>/dev/null || true
    if [[ -d "${ROOT}/apps/web/public" ]]; then
      rsync -a "${ROOT}/apps/web/public/" "${stand_dir}/public/" 2>/dev/null || true
    fi
    nohup env \
      PORT="$WEB_PORT" \
      HOSTNAME=0.0.0.0 \
      NODE_ENV=production \
      API_URL="$API_URL" \
      NEXT_PUBLIC_API_URL="$NEXT_PUBLIC_API_URL" \
      node "$standalone" \
      >"${LOG_DIR}/web.log" 2>&1 &
  else
    log "Starting Next.js web (dev) on :${WEB_PORT}"
    nohup env \
      PORT="$WEB_PORT" \
      API_URL="$API_URL" \
      NEXT_PUBLIC_API_URL="$NEXT_PUBLIC_API_URL" \
      npm run dev:web \
      >"${LOG_DIR}/web.log" 2>&1 &
  fi

  echo $! >"${RUN_DIR}/web.pid"
  wait_http "http://127.0.0.1:${WEB_PORT}/login" || {
    warn "Web failed to become ready — last log lines:"
    tail -n 40 "${LOG_DIR}/web.log" || true
    return 1
  }
}

start_worker() {
  load_env
  local entry
  entry="$(resolve_entry worker)" || {
    warn "Worker entry not found — run nest build first"
    return 1
  }
  kill_pidfile worker
  log "Starting worker → ${entry}"
  nohup env NODE_ENV="$NODE_ENV" NEST_WORKER_ROLES="${NEST_WORKER_ROLES:-*}" \
    node --enable-source-maps "$entry" \
    >"${LOG_DIR}/worker.log" 2>&1 &
  echo $! >"${RUN_DIR}/worker.pid"
  sleep 2
  if ! kill -0 "$(cat "${RUN_DIR}/worker.pid")" 2>/dev/null; then
    warn "Worker exited early — last log lines:"
    tail -n 40 "${LOG_DIR}/worker.log" || true
    return 1
  fi
  log "Worker running PID $(cat "${RUN_DIR}/worker.pid")"
}

start_scheduler() {
  load_env
  local entry
  entry="$(resolve_entry scheduler)" || {
    warn "Scheduler entry not found — run nest build first"
    return 1
  }
  kill_pidfile scheduler
  log "Starting scheduler → ${entry}"
  nohup env NODE_ENV="$NODE_ENV" \
    node --enable-source-maps "$entry" \
    >"${LOG_DIR}/scheduler.log" 2>&1 &
  echo $! >"${RUN_DIR}/scheduler.pid"
  sleep 2
  if ! kill -0 "$(cat "${RUN_DIR}/scheduler.pid")" 2>/dev/null; then
    warn "Scheduler exited early — last log lines:"
    tail -n 40 "${LOG_DIR}/scheduler.log" || true
    return 1
  fi
  log "Scheduler running PID $(cat "${RUN_DIR}/scheduler.pid")"
}

usage() {
  sed -n '2,16p' "$0" | sed 's/^# \{0,1\}//'
}

TARGET="all"
DO_RESTART=1
DO_WEB_PROD=0
for arg in "$@"; do
  case "$arg" in
    -h|--help) usage; exit 0 ;;
    --no-restart) DO_RESTART=0 ;;
    --prod) DO_WEB_PROD=1 ;;
    --restart-only) TARGET="restart" ;;
    api|web|nest|worker|scheduler|all|restart|status) TARGET="$arg" ;;
    *)
      warn "Unknown argument: $arg"
      usage
      exit 2
      ;;
  esac
done

case "$TARGET" in
  status)
    cmd_status
    echo "--- pidfiles ---"
    for f in api web worker scheduler; do
      if [[ -f "${RUN_DIR}/${f}.pid" ]]; then
        echo "${f}: $(cat "${RUN_DIR}/${f}.pid") alive=$(kill -0 "$(cat "${RUN_DIR}/${f}.pid")" 2>/dev/null && echo yes || echo no)"
      else
        echo "${f}: (no pidfile)"
      fi
    done
    exit 0
    ;;
  restart)
    load_env
    start_api
    start_web
    start_worker
    start_scheduler
    cmd_status
    exit 0
    ;;
  api)
    load_env
    build_api
    if [[ "$DO_RESTART" == "1" ]]; then start_api; fi
    ;;
  web)
    load_env
    if [[ "$DO_WEB_PROD" == "1" ]]; then build_web; fi
    if [[ "$DO_RESTART" == "1" ]]; then start_web; fi
    ;;
  worker)
    load_env
    npm run build:worker
    if [[ "$DO_RESTART" == "1" ]]; then start_worker; fi
    ;;
  scheduler)
    load_env
    npm run build:scheduler
    if [[ "$DO_RESTART" == "1" ]]; then start_scheduler; fi
    ;;
  nest)
    load_env
    build_nest
    if [[ "$DO_RESTART" == "1" ]]; then
      start_api
      start_worker
      start_scheduler
    fi
    ;;
  all)
    load_env
    build_nest
    if [[ "$DO_WEB_PROD" == "1" ]]; then build_web; fi
    if [[ "$DO_RESTART" == "1" ]]; then
      start_api
      start_web
      start_worker
      start_scheduler
    fi
    ;;
esac

log "Done (target=${TARGET} restart=${DO_RESTART})"
cmd_status
