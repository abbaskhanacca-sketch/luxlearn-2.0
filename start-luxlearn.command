#!/usr/bin/env bash
#
#  LuxLearn — one-click launcher
#  ------------------------------
#  Double-click this file in Finder (or run it in Terminal) to start the whole
#  app: the Luxembourgish voice worker + the backend that serves the app. It
#  then opens the app in your browser. Everything keeps running after you close
#  the Terminal window — run stop-luxlearn.command to shut it down, or just
#  double-click this again any time it's not responding (it's safe to re-run).
#
#  Use http://localhost:8010 — NOT 5173 (that was the old dev server).
#  Source of truth: https://github.com/abbaskhanacca-sketch/luxlearn-2.0
#
set -e
cd "$(dirname "$0")"

PORT="${LUX_PORT:-8010}"          # backend + app served here (8000 is used by another app)
WORKER_PORT="${FISH_TTS_PORT:-8333}"
URL="http://localhost:${PORT}"

echo "──────────────────────────────────────────────"
echo "  Starting LuxLearn …"
echo "──────────────────────────────────────────────"

# 1) Pull latest code from GitHub.
if git rev-parse --git-dir > /dev/null 2>&1; then
  echo "→ pulling latest from GitHub …"
  git pull --ff-only origin main 2>&1 || echo "  (git pull skipped — local changes present or no network)"
else
  echo "  (not a git repo — skipping pull)"
fi

# 2) Rebuild the app to pick up any changes.
echo "→ building app …"
npm run build

# 2) Start the Luxembourgish voice worker unless it's already up.
if curl -s -m 2 "http://127.0.0.1:${WORKER_PORT}/health" >/dev/null 2>&1; then
  echo "✓ voice worker already running"
else
  echo "→ starting voice worker (loads the model, ~15s) …"
  FISH_TTS_PORT="$WORKER_PORT" nohup app/tts_worker/start.sh > app/tts_worker.log 2>&1 &
fi

# 3) Start the backend (which serves the app) unless it's already up.
if curl -s -m 2 "http://127.0.0.1:${PORT}/api/health" >/dev/null 2>&1; then
  echo "✓ app server already running on ${PORT}"
else
  echo "→ starting app server on ${PORT} …"
  TTS_PROVIDER=fish nohup poc/.venv/bin/python -m uvicorn app.backend.main:app \
    --host 127.0.0.1 --port "${PORT}" > app/backend.log 2>&1 &
  printf "   waiting for it to be ready"
  for _ in $(seq 1 60); do
    if curl -s -m 2 "http://127.0.0.1:${PORT}/api/health" >/dev/null 2>&1; then break; fi
    printf "."; sleep 1
  done
  echo
fi

# 4) Open the app.
echo "✓ LuxLearn is ready at ${URL}"
echo "  (voice may take a few seconds the first time you hear a NEW sentence,"
echo "   then it's instant. Closing this window does NOT stop the app.)"
open "${URL}"
