#!/usr/bin/env bash
# Linux cloud acceptance for roadmap step 3:
# start Electron under Xvfb (+ optional openbox), screenshot, probe min size.
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
REPO_ROOT="$(cd "$ROOT/../.." && pwd)"
ARTIFACT_DIR="${DAILY_DESKTOP_ARTIFACT_DIR:-/tmp/daily-desktop-step3}"
DISPLAY_NUM="${DAILY_XVFB_DISPLAY:-99}"
DISPLAY=":${DISPLAY_NUM}"
export DISPLAY

mkdir -p "$ARTIFACT_DIR"
rm -f "$ARTIFACT_DIR"/*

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
  echo "warn: openbox not installed; external X resize may bypass WM size hints" >&2
fi

cleanup() {
  pkill -f 'electron .*dist/main/main.js' 2>/dev/null || true
  if [[ -n "${OPENBOX_PID}" ]]; then kill "$OPENBOX_PID" 2>/dev/null || true; fi
  kill "$XVFB_PID" 2>/dev/null || true
}
trap cleanup EXIT

# 1) Electron-native min-size verification (getMinimumSize + setSize clamp)
DAILY_DESKTOP_ARTIFACT_DIR="$ARTIFACT_DIR" \
  npx --prefix "$ROOT" electron "$ROOT/dist/main/main.js" --verify-min-size \
  >"$ARTIFACT_DIR/verify-min-size.log" 2>&1

# capturePage is often empty under this cloud shm setup; keep report, replace PNG via X11
if [[ ! -s "$ARTIFACT_DIR/electron-empty-window.png" ]]; then
  rm -f "$ARTIFACT_DIR/electron-empty-window.png"
fi

# 2) Long-lived window for X11 screenshot + optional external shrink probe
npx --prefix "$ROOT" electron "$ROOT/dist/main/main.js" \
  >"$ARTIFACT_DIR/electron-run.log" 2>&1 &
ELEC_PID=$!

WID=""
for _ in $(seq 1 50); do
  WID="$(xdotool search --name '^Daily$' 2>/dev/null | head -1 || true)"
  if [[ -n "$WID" ]]; then
    break
  fi
  sleep 0.2
done

if [[ -z "$WID" ]]; then
  echo "failed to find Daily window" >&2
  exit 1
fi

sleep 0.8
import -window "$WID" "$ARTIFACT_DIR/electron-empty-window.png"
scrot "$ARTIFACT_DIR/electron-empty-window-screen.png"

# External shrink attempt (validates WM size hints when openbox is present)
xdotool windowsize "$WID" 400 250 || true
sleep 0.5
xwininfo -id "$WID" >"$ARTIFACT_DIR/xwininfo-after-xdotool-shrink.txt"
import -window "$WID" "$ARTIFACT_DIR/electron-after-external-shrink.png"

python3 - <<'PY' "$ARTIFACT_DIR"
import json, re, sys
from pathlib import Path
artifact = Path(sys.argv[1])
report = json.loads((artifact / "min-size-verification.json").read_text())
if not report.get("passed"):
    raise SystemExit("Electron min-size verification failed")
info = (artifact / "xwininfo-after-xdotool-shrink.txt").read_text()
width = int(re.search(r"Width:\s+(\d+)", info).group(1))
height = int(re.search(r"Height:\s+(\d+)", info).group(1))
external = {
    "method": "xdotool windowsize 400 250 then xwininfo",
    "width": width,
    "height": height,
    "heldAtOrAbove480x320": width >= 480 and height >= 320,
}
(artifact / "external-shrink-check.json").write_text(json.dumps(external, indent=2) + "\n")
print(json.dumps({"electronApi": report["assertions"], "externalX11": external}, indent=2))
if not (artifact / "electron-empty-window.png").stat().st_size:
    raise SystemExit("screenshot missing/empty")
PY

echo "artifacts written to $ARTIFACT_DIR"
