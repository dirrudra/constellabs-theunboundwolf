#!/usr/bin/env bash

PROJECT_ROOT="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")/.." && pwd)"
RUNTIME_DIR="$PROJECT_ROOT/.run"

service_running() {
  local pid_file="$1"
  local pid
  [ -f "$pid_file" ] || return 1
  pid="$(<"$pid_file")"
  [[ "$pid" =~ ^[0-9]+$ ]] || return 1
  kill -0 -- "-$pid" 2>/dev/null
}

start_service() {
  local name="$1"
  local directory="$2"
  shift 2
  local pid_file="$RUNTIME_DIR/$name.pid"
  local log_file="$RUNTIME_DIR/$name.log"
  local pid

  if ! command -v "$1" >/dev/null 2>&1; then
    printf '%s\n' "Cannot start $name: required command '$1' was not found." >&2
    return 1
  fi

  if service_running "$pid_file"; then
    printf '%s\n' "$name is already running (PID $(<"$pid_file"))."
    return 0
  fi
  rm -f "$pid_file"
  mkdir -p "$RUNTIME_DIR"

  set -m
  (cd "$directory" && exec "$@") >"$log_file" 2>&1 </dev/null &
  pid=$!
  set +m
  printf '%s\n' "$pid" >"$pid_file"

  sleep 1
  if service_running "$pid_file"; then
    printf '%s\n' "$name started (PID $pid); log: $log_file"
  else
    rm -f "$pid_file"
    printf '%s\n' "$name failed to start. Last log lines:" >&2
    tail -n 20 "$log_file" >&2 || true
    return 1
  fi
}

start_apps() {
  local configured=0
  local failed=0
  local frontend_dir=""

  if [ -f "$PROJECT_ROOT/frontend/package.json" ]; then
    frontend_dir="$PROJECT_ROOT/frontend"
  elif [ -f "$PROJECT_ROOT/package.json" ]; then
    frontend_dir="$PROJECT_ROOT"
  fi

  if [ -n "$frontend_dir" ]; then
    configured=1
    start_service frontend "$frontend_dir" npm run dev -- --host 127.0.0.1 || failed=1
  fi

  if [ -f "$PROJECT_ROOT/backend/main.py" ]; then
    configured=1
    start_service backend "$PROJECT_ROOT/backend" python3 -m uvicorn main:app \
      --host 127.0.0.1 --port 8000 || failed=1
  fi

  if [ "$configured" -eq 0 ]; then
    printf '%s\n' "No app configured. Expected frontend/package.json (or package.json) and optionally backend/main.py." >&2
    return 2
  fi
  return "$failed"
}

stop_service() {
  local name="$1"
  local pid_file="$RUNTIME_DIR/$name.pid"
  local pid
  local attempt

  if [ ! -f "$pid_file" ]; then
    printf '%s\n' "$name is not running (no PID file)."
    return 0
  fi
  pid="$(<"$pid_file")"
  if [[ ! "$pid" =~ ^[0-9]+$ ]]; then
    printf '%s\n' "$name has an invalid PID file; remove it only after checking the process." >&2
    return 1
  fi
  if ! kill -0 -- "-$pid" 2>/dev/null; then
    rm -f "$pid_file"
    printf '%s\n' "$name was already stopped."
    return 0
  fi

  if ! kill -TERM -- "-$pid"; then
    printf '%s\n' "Could not signal $name process group $pid." >&2
    return 1
  fi
  for attempt in 1 2 3 4 5; do
    kill -0 -- "-$pid" 2>/dev/null || break
    sleep 1
  done
  if kill -0 -- "-$pid" 2>/dev/null; then
    if ! kill -KILL -- "-$pid"; then
      printf '%s\n' "Could not force-stop $name process group $pid." >&2
      return 1
    fi
  fi
  rm -f "$pid_file"
  printf '%s\n' "$name stopped."
}

stop_apps() {
  local failed=0
  stop_service frontend || failed=1
  stop_service backend || failed=1
  return "$failed"
}

status_service() {
  local name="$1"
  local pid_file="$RUNTIME_DIR/$name.pid"
  if service_running "$pid_file"; then
    printf '%s\n' "$name: RUNNING (PID $(<"$pid_file"))"
    return 0
  fi
  if [ -f "$pid_file" ]; then
    rm -f "$pid_file"
  fi
  printf '%s\n' "$name: STOPPED"
  return 1
}

status_apps() {
  local configured=0
  local failed=0

  printf '%s\n' "=== $(basename "$PROJECT_ROOT") status ==="
  if [ -f "$PROJECT_ROOT/frontend/package.json" ] || [ -f "$PROJECT_ROOT/package.json" ]; then
    configured=1
    status_service frontend || failed=1
  fi
  if [ -f "$PROJECT_ROOT/backend/main.py" ]; then
    configured=1
    status_service backend || failed=1
  fi
  if [ "$configured" -eq 0 ]; then
    printf '%s\n' "No app configured. Expected frontend/package.json (or package.json) and optionally backend/main.py."
    return 2
  fi
  return "$failed"
}
