#!/usr/bin/env bash
# Linux cloud acceptance for roadmap step 8a (local assistant API) and step 8:
# 720/390/320 rearrange, plus step-7 desktop screenshots and prior renderer checks.
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
REPO_ROOT="$(cd "$ROOT/../.." && pwd)"
ARTIFACT_DIR="${DAILY_DESKTOP_ARTIFACT_DIR:-/tmp/daily-desktop-step8}"
DISPLAY_NUM="${DAILY_XVFB_DISPLAY:-99}"

mkdir -p "$ARTIFACT_DIR"
rm -rf "$ARTIFACT_DIR"/*
mkdir -p "$ARTIFACT_DIR"

cd "$REPO_ROOT"
npm run build -w @daily/desktop

pkill -f 'electron .*dist/main/main.js' 2>/dev/null || true
sleep 0.3

STARTED_XVFB=0
if [[ -n "${DISPLAY:-}" ]] && xdpyinfo >/dev/null 2>&1; then
  echo "using existing DISPLAY=$DISPLAY"
  XVFB_PID=""
else
  DISPLAY=":${DISPLAY_NUM}"
  export DISPLAY
  pkill -f "Xvfb ${DISPLAY}" 2>/dev/null || true
  Xvfb "$DISPLAY" -screen 0 1280x960x24 -ac +extension GLX +render -noreset \
    >/tmp/daily-xvfb.log 2>&1 &
  XVFB_PID=$!
  STARTED_XVFB=1
  sleep 0.8
fi

if command -v openbox >/dev/null 2>&1; then
  openbox >/tmp/daily-openbox.log 2>&1 &
  OPENBOX_PID=$!
  sleep 0.5
else
  OPENBOX_PID=""
  echo "warn: openbox not installed" >&2
fi

if command -v dbus-launch >/dev/null 2>&1; then
  eval "$(dbus-launch --sh-syntax)"
fi
if command -v gnome-keyring-daemon >/dev/null 2>&1; then
  printf '\n' | gnome-keyring-daemon --unlock --components=secrets >/dev/null
  eval "$(gnome-keyring-daemon --start --components=secrets)"
  export GNOME_KEYRING_CONTROL
fi

cleanup() {
  pkill -f 'electron .*dist/main/main.js' 2>/dev/null || true
  if [[ -n "${OPENBOX_PID}" ]]; then kill "$OPENBOX_PID" 2>/dev/null || true; fi
  if [[ -n "${XVFB_PID}" ]]; then kill "$XVFB_PID" 2>/dev/null || true; fi
  if [[ -n "${DBUS_SESSION_BUS_PID:-}" ]]; then kill "$DBUS_SESSION_BUS_PID" 2>/dev/null || true; fi
}
trap cleanup EXIT

DB_PATH="$ARTIFACT_DIR/verify-state.sqlite"
USER_DATA="$ARTIFACT_DIR/user-data"
mkdir -p "$USER_DATA"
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
    scrot "$out"
    return
  fi
  if command -v ffmpeg >/dev/null 2>&1; then
    ffmpeg -y -f x11grab -video_size 1280x960 -i "${DISPLAY}.0" -frames:v 1 "$out" \
      >/tmp/daily-ffmpeg-capture.log 2>&1
    return
  fi
  echo "no X11 screenshot tool (import/scrot/ffmpeg)" >&2
  return 1
}

timeout 45s npx --prefix "$ROOT" electron "$ROOT/dist/main/main.js" --check-edit-drafts --demo-seed \
  --password-store=gnome-libsecret \
  --user-data-dir="$USER_DATA" \
  >"$ARTIFACT_DIR/check-edit-drafts.log" 2>&1
EDIT_DRAFT_STATUS=$?
if [[ "$EDIT_DRAFT_STATUS" -ne 0 ]]; then
  echo "edit-draft preservation check failed" >&2
  cat "$ARTIFACT_DIR/check-edit-drafts.log" >&2 || true
  exit "$EDIT_DRAFT_STATUS"
fi
echo "edit-draft preservation check passed"
cat "$ARTIFACT_DIR/check-edit-drafts.log" || true

timeout 45s npx --prefix "$ROOT" electron "$ROOT/dist/main/main.js" --check-drag-gap --demo-seed \
  --password-store=gnome-libsecret \
  --user-data-dir="$USER_DATA" \
  >"$ARTIFACT_DIR/check-drag-gap.log" 2>&1
DRAG_GAP_STATUS=$?
if [[ "$DRAG_GAP_STATUS" -ne 0 ]]; then
  echo "drag-gap drop check failed" >&2
  cat "$ARTIFACT_DIR/check-drag-gap.log" >&2 || true
  exit "$DRAG_GAP_STATUS"
fi
echo "drag-gap drop check passed"
cat "$ARTIFACT_DIR/check-drag-gap.log" || true

timeout 60s npx --prefix "$ROOT" electron "$ROOT/dist/main/main.js" --check-narrow-layout --ghost-demo \
  --password-store=gnome-libsecret \
  --user-data-dir="$USER_DATA" \
  >"$ARTIFACT_DIR/check-narrow-layout.log" 2>&1
NARROW_STATUS=$?
if [[ "$NARROW_STATUS" -ne 0 ]]; then
  echo "narrow-layout check failed" >&2
  cat "$ARTIFACT_DIR/check-narrow-layout.log" >&2 || true
  exit "$NARROW_STATUS"
fi
echo "narrow-layout check passed"
cat "$ARTIFACT_DIR/check-narrow-layout.log" || true

STEP8A_USER_DATA="$ARTIFACT_DIR/user-data-step8a"
mkdir -p "$STEP8A_USER_DATA"
if ! DAILY_DATABASE_PATH="$ARTIFACT_DIR/step8a-state.sqlite" \
  timeout 45s npx --prefix "$ROOT" electron "$ROOT/dist/main/main.js" --check-assistant-api \
  --password-store=gnome-libsecret \
  --user-data-dir="$STEP8A_USER_DATA" \
  >"$ARTIFACT_DIR/check-assistant-api.log" 2>&1; then
  echo "assistant-api check failed" >&2
  cat "$ARTIFACT_DIR/check-assistant-api.log" >&2 || true
  exit 1
fi
echo "assistant-api check passed"
cat "$ARTIFACT_DIR/check-assistant-api.log" || true

STEP8_USER_DATA="$ARTIFACT_DIR/user-data-step8"
mkdir -p "$STEP8_USER_DATA"
timeout 90s npx --prefix "$ROOT" electron "$ROOT/dist/main/main.js" --screenshot-step8 --ghost-demo \
  --password-store=gnome-libsecret \
  --user-data-dir="$STEP8_USER_DATA" \
  >"$ARTIFACT_DIR/screenshot-step8.log" 2>&1

timeout 45s npx --prefix "$ROOT" electron "$ROOT/dist/main/main.js" --screenshot-step7 --demo-seed \
  --password-store=gnome-libsecret \
  --user-data-dir="$USER_DATA" \
  >"$ARTIFACT_DIR/screenshot-step7.log" 2>&1

need_fallback=0
for name in planning-routes.png planning-detail.png guide.png capture.png ai-settings.png; do
  if [[ ! -s "$ARTIFACT_DIR/$name" ]]; then
    need_fallback=1
  fi
done

if [[ "$need_fallback" -eq 1 ]]; then
  echo "capturePage incomplete; falling back to X11 grab" >&2
  cat "$ARTIFACT_DIR/screenshot-step7.log" >&2 || true
  npx --prefix "$ROOT" electron "$ROOT/dist/main/main.js" --demo-seed --ui-mode=planning \
    --user-data-dir="$USER_DATA" \
    >"$ARTIFACT_DIR/electron-planning.log" 2>&1 &
  ELEC_PID=$!
  WID=""
  for _ in $(seq 1 60); do
    WID="$(xdotool search --name '^Daily$' 2>/dev/null | head -1 || true)"
    if [[ -n "$WID" ]]; then break; fi
    sleep 0.2
  done
  if [[ -z "$WID" ]]; then
    echo "failed to find Daily window" >&2
    cat "$ARTIFACT_DIR/electron-planning.log" >&2 || true
    exit 1
  fi
  sleep 1.0
  x11_capture "$WID" "$ARTIFACT_DIR/planning-routes.png"
  pkill -f 'electron .*dist/main/main.js' 2>/dev/null || true
  wait "$ELEC_PID" 2>/dev/null || true
fi

python3 - <<'PY' "$ARTIFACT_DIR"
from pathlib import Path
import sys
artifact = Path(sys.argv[1])
for name in (
    "assistant-planning-ghost.png",
    "assistant-guide-no-ghost.png",
    "planning-routes.png",
    "planning-detail.png",
    "guide.png",
    "capture.png",
    "ai-settings.png",
    "720-planning.png",
    "720-planning-detail.png",
    "720-planning-edit.png",
    "720-guide.png",
    "720-capture.png",
    "720-ai-settings.png",
    "390-planning.png",
    "390-planning-detail.png",
    "390-planning-edit.png",
    "390-guide.png",
    "390-capture.png",
    "390-ai-settings.png",
    "320-planning.png",
    "320-planning-detail.png",
    "320-planning-edit.png",
    "320-guide.png",
    "320-capture.png",
    "320-ai-settings.png",
):
    path = artifact / name
    if not path.exists() or path.stat().st_size == 0:
        raise SystemExit(f"screenshot missing/empty: {name}")
    print(f"ok {name}: {path.stat().st_size} bytes")
PY

echo "artifacts written to $ARTIFACT_DIR"
