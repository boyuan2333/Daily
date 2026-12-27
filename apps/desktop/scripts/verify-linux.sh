#!/usr/bin/env bash
# Linux cloud acceptance for roadmap step 6:
# mock OpenAI-compatible server + Electron screenshots (key settings, planning ghosts, guide).
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
REPO_ROOT="$(cd "$ROOT/../.." && pwd)"
ARTIFACT_DIR="${DAILY_DESKTOP_ARTIFACT_DIR:-/tmp/daily-desktop-step6}"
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
pkill -f 'mock-ai-server.mjs' 2>/dev/null || true
sleep 0.3

Xvfb "$DISPLAY" -screen 0 1280x960x24 -ac +extension GLX +render -noreset \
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

# Session bus + unlocked gnome-keyring. Electron safeStorage on Linux talks to
# libsecret and will hang if GNOME_KEYRING_CONTROL is missing.
KEYRING_BACKEND="unavailable"
if command -v dbus-launch >/dev/null 2>&1; then
  eval "$(dbus-launch --sh-syntax)"
fi
if command -v gnome-keyring-daemon >/dev/null 2>&1; then
  printf '\n' | gnome-keyring-daemon --unlock --components=secrets >/dev/null
  eval "$(gnome-keyring-daemon --start --components=secrets)"
  export GNOME_KEYRING_CONTROL
  KEYRING_BACKEND="gnome-libsecret"
fi
echo "safeStorage backend probe: $KEYRING_BACKEND" | tee "$ARTIFACT_DIR/safestorage-backend.txt"

cleanup() {
  pkill -f 'electron .*dist/main/main.js' 2>/dev/null || true
  pkill -f 'mock-ai-server.mjs' 2>/dev/null || true
  if [[ -n "${OPENBOX_PID}" ]]; then kill "$OPENBOX_PID" 2>/dev/null || true; fi
  kill "$XVFB_PID" 2>/dev/null || true
  if [[ -n "${DBUS_SESSION_BUS_PID:-}" ]]; then kill "$DBUS_SESSION_BUS_PID" 2>/dev/null || true; fi
}
trap cleanup EXIT

DB_PATH="$ARTIFACT_DIR/verify-state.sqlite"
USER_DATA="$ARTIFACT_DIR/user-data"
mkdir -p "$USER_DATA"
export DAILY_DATABASE_PATH="$DB_PATH"
export DAILY_DESKTOP_ARTIFACT_DIR="$ARTIFACT_DIR"
export DAILY_AI_SCREENSHOT_KEY="linux-screenshot-isolated-key"

node "$ROOT/scripts/mock-ai-server.mjs" >"$ARTIFACT_DIR/mock-ai-server.log" 2>&1 &
MOCK_PID=$!
MOCK_URL=""
for _ in $(seq 1 40); do
  if [[ -f "$ARTIFACT_DIR/mock-ai-server.log" ]]; then
    MOCK_URL="$(grep -o 'MOCK_AI_URL=.*' "$ARTIFACT_DIR/mock-ai-server.log" | tail -1 | cut -d= -f2- || true)"
  fi
  if [[ -n "$MOCK_URL" ]]; then break; fi
  sleep 0.1
done
if [[ -z "$MOCK_URL" ]]; then
  echo "mock AI server failed to start" >&2
  cat "$ARTIFACT_DIR/mock-ai-server.log" >&2 || true
  exit 1
fi
export DAILY_AI_ENDPOINT="$MOCK_URL"
export DAILY_AI_MODEL="mock-model"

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

timeout 60s npx --prefix "$ROOT" electron "$ROOT/dist/main/main.js" --screenshot-step6 --demo-seed \
  --password-store=gnome-libsecret \
  --user-data-dir="$USER_DATA" \
  >"$ARTIFACT_DIR/screenshot-step6.log" 2>&1

PLAN_OK=0
GUIDE_OK=0
KEY_OK=0
if [[ -s "$ARTIFACT_DIR/planning-with-ghosts.png" ]]; then PLAN_OK=1; fi
if [[ -s "$ARTIFACT_DIR/guide-no-ghosts.png" ]]; then GUIDE_OK=1; fi
if [[ -s "$ARTIFACT_DIR/key-settings.png" ]]; then KEY_OK=1; fi

if [[ "$PLAN_OK" -eq 0 || "$GUIDE_OK" -eq 0 || "$KEY_OK" -eq 0 ]]; then
  echo "capturePage incomplete; falling back to X11 grab" >&2
  if [[ "$KEY_OK" -eq 0 ]]; then
    npx --prefix "$ROOT" electron "$ROOT/dist/main/main.js" --demo-seed --ui-mode=planning \
      --user-data-dir="$USER_DATA" \
      >"$ARTIFACT_DIR/electron-settings.log" 2>&1 &
    ELEC_PID=$!
    WID=""
    for _ in $(seq 1 60); do
      WID="$(xdotool search --name '^Daily$' 2>/dev/null | head -1 || true)"
      if [[ -n "$WID" ]]; then break; fi
      sleep 0.2
    done
    if [[ -z "$WID" ]]; then
      echo "failed to find Daily window (settings)" >&2
      cat "$ARTIFACT_DIR/electron-settings.log" >&2 || true
      cat "$ARTIFACT_DIR/screenshot-step6.log" >&2 || true
      exit 1
    fi
    sleep 1.0
    x11_capture "$WID" "$ARTIFACT_DIR/key-settings.png"
    pkill -f 'electron .*dist/main/main.js' 2>/dev/null || true
    wait "$ELEC_PID" 2>/dev/null || true
  fi
fi

python3 - <<'PY' "$ARTIFACT_DIR" "$DB_PATH" "$USER_DATA"
from pathlib import Path
import sys
artifact = Path(sys.argv[1])
db = Path(sys.argv[2])
user_data = Path(sys.argv[3])
secret = b"linux-screenshot-isolated-key"
for name in ("key-settings.png", "planning-with-ghosts.png", "guide-no-ghosts.png"):
    path = artifact / name
    if not path.exists() or path.stat().st_size == 0:
        raise SystemExit(f"screenshot missing/empty: {name}")
    print(f"ok {name}: {path.stat().st_size} bytes")
if db.exists() and secret in db.read_bytes():
    raise SystemExit("API key leaked into SQLite")
for path in user_data.rglob("*"):
    if path.is_file() and path.name != "ai-api-key.safe" and secret in path.read_bytes():
        raise SystemExit(f"API key leaked into {path}")
config = user_data / "ai-provider-config.json"
if config.exists() and secret.decode() in config.read_text(encoding="utf-8"):
    raise SystemExit("API key leaked into provider config")
print("ok key not present in sqlite/config")
PY

echo "artifacts written to $ARTIFACT_DIR"
