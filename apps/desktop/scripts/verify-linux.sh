#!/usr/bin/env bash
# Linux cloud acceptance for roadmap step 4:
# start Electron under Xvfb, seed demo, screenshot guide + planning detail.
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
REPO_ROOT="$(cd "$ROOT/../.." && pwd)"
ARTIFACT_DIR="${DAILY_DESKTOP_ARTIFACT_DIR:-/tmp/daily-desktop-step4}"
DISPLAY_NUM="${DAILY_XVFB_DISPLAY:-99}"
DISPLAY=":${DISPLAY_NUM}"
export DISPLAY

mkdir -p "$ARTIFACT_DIR"
rm -rf "$ARTIFACT_DIR"/*
mkdir -p "$ARTIFACT_DIR"

cd "$REPO_ROOT"
npm run build -w @daily/desktop

pkill -f "Xvfb ${DISPLAY}" 2>/dev/null || true
pkill -f 'openbox' 2>/dev/null || true
pkill -f 'electron .*dist/main/main.js' 2>/dev/null || true
sleep 0.3

Xvfb "$DISPLAY" -screen 0 1280x800x24 -ac +extension GLX +render -noreset \
  >/tmp/daily-xvfb.log 2>&1 &
XVFB_PID=$!
sleep 0.8

if command -v openbox >/dev/null 2>&1; then
  openbox >/tmp/daily-openbox.log 2>&1 &
  OPENBOX_PID=$!
  sleep 0.5
else
  OPENBOX_PID=""
  echo "warn: openbox not installed" >&2
fi

cleanup() {
  pkill -f 'electron .*dist/main/main.js' 2>/dev/null || true
  if [[ -n "${OPENBOX_PID}" ]]; then kill "$OPENBOX_PID" 2>/dev/null || true; fi
  kill "$XVFB_PID" 2>/dev/null || true
}
trap cleanup EXIT

DB_PATH="$ARTIFACT_DIR/verify-state.sqlite"
export DAILY_DATABASE_PATH="$DB_PATH"
export DAILY_DESKTOP_ARTIFACT_DIR="$ARTIFACT_DIR"

x11_capture() {
  local wid="$1"
  local out="$2"
  if command -v import >/dev/null 2>&1; then
    import -window "$wid" "$out"
    return
  fi
  if command -v scrot >/dev/null 2>&1; then
    # scrot cannot target a window id portably; grab the display.
    scrot "$out"
    return
  fi
  if command -v ffmpeg >/dev/null 2>&1; then
    ffmpeg -y -f x11grab -video_size 1280x800 -i "${DISPLAY}.0" -frames:v 1 "$out" \
      >/tmp/daily-ffmpeg-capture.log 2>&1
    return
  fi
  echo "no X11 screenshot tool (import/scrot/ffmpeg)" >&2
  return 1
}

# 1) Prefer Electron capturePage for both modes in one process
npx --prefix "$ROOT" electron "$ROOT/dist/main/main.js" --screenshot-step4 --demo-seed \
  >"$ARTIFACT_DIR/screenshot-step4.log" 2>&1

GUIDE_OK=0
PLAN_OK=0
if [[ -s "$ARTIFACT_DIR/guide.png" ]]; then GUIDE_OK=1; fi
if [[ -s "$ARTIFACT_DIR/planning-route-detail.png" ]]; then PLAN_OK=1; fi

# 2) If capturePage failed (empty), fall back to X11 grab with long-lived windows
if [[ "$GUIDE_OK" -eq 0 || "$PLAN_OK" -eq 0 ]]; then
  echo "capturePage incomplete; falling back to X11 grab" >&2
  rm -f "$DB_PATH"

  if [[ "$GUIDE_OK" -eq 0 ]]; then
    npx --prefix "$ROOT" electron "$ROOT/dist/main/main.js" --demo-seed --ui-mode=guide \
      >"$ARTIFACT_DIR/electron-guide.log" 2>&1 &
    ELEC_PID=$!
    WID=""
    for _ in $(seq 1 60); do
      WID="$(xdotool search --name '^Daily$' 2>/dev/null | head -1 || true)"
      if [[ -n "$WID" ]]; then break; fi
      sleep 0.2
    done
    if [[ -z "$WID" ]]; then
      echo "failed to find Daily window (guide)" >&2
      cat "$ARTIFACT_DIR/electron-guide.log" >&2 || true
      exit 1
    fi
    sleep 1.0
    x11_capture "$WID" "$ARTIFACT_DIR/guide.png"
    pkill -f 'electron .*dist/main/main.js' 2>/dev/null || true
    wait "$ELEC_PID" 2>/dev/null || true
    sleep 0.4
  fi

  if [[ "$PLAN_OK" -eq 0 ]]; then
    npx --prefix "$ROOT" electron "$ROOT/dist/main/main.js" --demo-seed --ui-mode=planning \
      >"$ARTIFACT_DIR/electron-planning.log" 2>&1 &
    ELEC_PID=$!
    WID=""
    for _ in $(seq 1 60); do
      WID="$(xdotool search --name '^Daily$' 2>/dev/null | head -1 || true)"
      if [[ -n "$WID" ]]; then break; fi
      sleep 0.2
    done
    if [[ -z "$WID" ]]; then
      echo "failed to find Daily window (planning)" >&2
      cat "$ARTIFACT_DIR/electron-planning.log" >&2 || true
      exit 1
    fi
    sleep 1.0
    x11_capture "$WID" "$ARTIFACT_DIR/planning-route-detail.png"
    pkill -f 'electron .*dist/main/main.js' 2>/dev/null || true
    wait "$ELEC_PID" 2>/dev/null || true
  fi
fi

python3 - <<'PY' "$ARTIFACT_DIR"
from pathlib import Path
import sys
artifact = Path(sys.argv[1])
for name in ("guide.png", "planning-route-detail.png"):
    path = artifact / name
    if not path.exists() or path.stat().st_size == 0:
        raise SystemExit(f"screenshot missing/empty: {name}")
    print(f"ok {name}: {path.stat().st_size} bytes")
PY

echo "artifacts written to $ARTIFACT_DIR"
