#!/usr/bin/env bash
# phone.sh — serve LuxLearn to your phone over Tailscale (HTTPS) and keep the Mac awake.
#
# What it does, in order:
#   1. Builds the frontend (so the phone gets the latest UI). Skip with SKIP_BUILD=1.
#   2. Exposes :PORT over Tailscale HTTPS — PRIVATE to your tailnet (uses `serve`,
#      never `funnel`, so it is NOT on the public internet). HTTPS is what lets the
#      phone microphone work.
#   3. Runs the backend on :PORT under `caffeinate` so the Mac won't sleep mid-session.
#
# Usage:
#   ./phone.sh              # build + serve + run (Ctrl-C to stop)
#   SKIP_BUILD=1 ./phone.sh # skip the rebuild (faster start, unchanged code)
#   PORT=8010 ./phone.sh    # override the port (default 8010 — :8000 is your other server)
set -euo pipefail
cd "$(dirname "$0")"

PORT="${PORT:-8010}"
HOST="${HOST:-0.0.0.0}"

# Resolve the tailscale CLI: PATH first, then the GUI app bundle (the cask app
# only adds a /usr/local/bin symlink after you enable it in the app).
TS="$(command -v tailscale || true)"
if [ -z "$TS" ] && [ -x "/Applications/Tailscale.app/Contents/MacOS/Tailscale" ]; then
  TS="/Applications/Tailscale.app/Contents/MacOS/Tailscale"
fi

# 1. Fresh build so the phone always loads the latest UI.
if [ "${SKIP_BUILD:-0}" != "1" ]; then
  echo "→ Building frontend…"
  npm run build
fi

# 2. Expose :PORT over Tailscale HTTPS (idempotent — safe to run every time).
if [ -n "$TS" ]; then
  if "$TS" serve --bg "$PORT" 2>/tmp/luxlearn_ts.err; then
    echo "→ Tailscale is serving :$PORT over HTTPS. Open this on your phone:"
    "$TS" serve status 2>/dev/null || true
  else
    echo "⚠ Couldn't start 'tailscale serve':"
    sed 's/^/    /' /tmp/luxlearn_ts.err
    echo "    Fix: open the Tailscale app + sign in, then enable MagicDNS + HTTPS"
    echo "    Certificates at https://login.tailscale.com (DNS page). Re-run ./phone.sh."
  fi
else
  echo "⚠ tailscale CLI not found. Install: brew install --cask tailscale (then open the app + sign in)."
fi

# 3. If the backend is already up on :PORT, don't double-start — just point them at it.
if lsof -nP -iTCP:"$PORT" -sTCP:LISTEN -t >/dev/null 2>&1; then
  echo "→ Backend already running on :$PORT — nothing else to do. Open the URL above."
  exit 0
fi

# 4. Run the backend on :PORT and keep the Mac awake (-i = no idle sleep) while it serves.
echo "→ Starting backend on http://localhost:$PORT  (Ctrl-C to stop)"
exec caffeinate -i poc/.venv/bin/python -m uvicorn app.backend.main:app --host "$HOST" --port "$PORT"
