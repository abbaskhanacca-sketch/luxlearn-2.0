#!/usr/bin/env bash
#
#  LuxLearn — stop everything started by start-luxlearn.command
#  (the app server + the Luxembourgish voice worker). Safe to run anytime.
#
cd "$(dirname "$0")"
PORT="${LUX_PORT:-8010}"
WORKER_PORT="${FISH_TTS_PORT:-8333}"

stopped=0
for p in "$PORT" "$WORKER_PORT"; do
  pids=$(lsof -ti tcp:"$p" -sTCP:LISTEN 2>/dev/null || true)
  if [ -n "$pids" ]; then
    echo "→ stopping process on port $p (pid $pids)"
    kill $pids 2>/dev/null || true
    stopped=1
  fi
done

[ "$stopped" -eq 1 ] && echo "✓ LuxLearn stopped." || echo "Nothing was running."
