#!/usr/bin/env bash
# Runs on the remote engine host (Spark). Reads autorag arguments as NUL-separated words from stdin so that
# questions never pass through a shell command line, loads the Qwen key from .env (chmod 600) and runs autorag.
set -euo pipefail
ROOT="$(cd "$(dirname "$0")" && pwd)"
cd "$ROOT"
mapfile -d '' ARGS
set -a; . ./.env; set +a
exec "$HOME/.bun/bin/autorag" --config "$ROOT/.autorag/config.json" "${ARGS[@]}"
