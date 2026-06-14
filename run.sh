#!/usr/bin/env bash
# Launch the Luxembourgish Tutor (FastAPI + local speech + Gemini brain).
set -e
cd "$(dirname "$0")"
HOST="${HOST:-0.0.0.0}"   # 0.0.0.0 so your phone can reach it over Tailscale/LAN
PORT="${PORT:-8000}"

# Start the fish-speech TTS worker unless it's already up (or disabled via
# TTS_PROVIDER=vits). The backend falls back to the in-process VITS voice until
# the worker is ready, so startup isn't blocked on the ~15s model load.
TTS_PROVIDER="${TTS_PROVIDER:-fish}"
FISH_TTS_PORT="${FISH_TTS_PORT:-8333}"
if [ "$TTS_PROVIDER" = "fish" ]; then
  if ! curl -s -m 2 "http://127.0.0.1:${FISH_TTS_PORT}/health" >/dev/null 2>&1; then
    echo "→ starting fish-speech TTS worker on :${FISH_TTS_PORT} (log: app/tts_worker.log)"
    nohup app/tts_worker/start.sh > app/tts_worker.log 2>&1 &
  fi
fi

echo "→ http://localhost:${PORT}  (open this on your Mac)"
exec poc/.venv/bin/python -m uvicorn app.backend.main:app --host "$HOST" --port "$PORT" "$@"
