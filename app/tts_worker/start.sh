#!/usr/bin/env bash
# Launch the fish-speech TTS worker (started by start-luxlearn.command; safe to run standalone).
set -e
cd "$(dirname "$0")/../.."   # project root
exec env PYTORCH_ENABLE_MPS_FALLBACK=1 PYTHONPATH="bakeoff/fish-speech" \
  bakeoff/fish-speech/.venv/bin/python app/tts_worker/fish_worker.py \
  --checkpoint bakeoff/fish-speech/checkpoints/s1-mini-lb \
  --port "${FISH_TTS_PORT:-8333}"
