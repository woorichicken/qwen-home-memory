#!/usr/bin/env bash
# Runs on Spark. (Re)starts the screen server next to the local autorag index (no ssh hop), bound to the
# tailscale IP only — never 0.0.0.0 or a public address. PID goes to .server.pid, output to .server.log.
set -euo pipefail
ROOT="$(cd "$(dirname "$0")" && pwd)"
cd "$ROOT"
PORT="${PORT:-4310}"
HOST_IP="$(tailscale ip -4 | head -1)"
if [ -z "$HOST_IP" ]; then echo "tailscale IP not found — not starting" >&2; exit 1; fi
if [ -f .server.pid ] && kill -0 "$(cat .server.pid)" 2>/dev/null; then
  kill "$(cat .server.pid)"
  sleep 1
fi
HOST="$HOST_IP" PORT="$PORT" AUTORAG_REMOTE="" VISUAL_SEARCH=1 VISUAL_SEARCH_SCRIPT="$ROOT/vs.sh" \
  nohup "$HOME/.bun/bin/bun" server.ts > "$ROOT/.server.log" 2>&1 < /dev/null &
echo $! > .server.pid
sleep 2
curl -s -o /dev/null -w "http://$HOST_IP:$PORT pid $(cat .server.pid) overview %{http_code}\n" "http://$HOST_IP:$PORT/api/overview"
