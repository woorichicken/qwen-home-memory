#!/usr/bin/env bash
# Pushes corpus, autorag config and the stdin wrapper to the Spark engine host and re-indexes there.
# The Qwen key goes over ssh stdin into a chmod 600 .env on the remote; it never appears on a command line.
set -euo pipefail
cd "$(dirname "$0")/.."
REMOTE="${AUTORAG_REMOTE:-spark-ts}"
ROOT="${AUTORAG_REMOTE_ROOT:-/home/lightsoft/jobs/qwen-home-memory}"
ssh "$REMOTE" "mkdir -p $ROOT/.autorag && chmod 700 $ROOT"
AUTORAG_ROOT="$ROOT" AUTORAG_CONFIG_OUT=".autorag/remote-config.json" bun scripts/autorag-config.ts
rsync -a --delete corpus/ "$REMOTE:$ROOT/corpus/"
rsync -a scripts/remote/ar.sh "$REMOTE:$ROOT/ar.sh"
rsync -a .autorag/remote-config.json "$REMOTE:$ROOT/.autorag/config.json"
if [ "${SYNC_KEY:-0}" = "1" ]; then
  ssh "$REMOTE" "umask 077; cat > $ROOT/.env; chmod 600 $ROOT/.env" < .env
fi
printf 'lite\0refresh\0--full\0' | ssh "$REMOTE" "$ROOT/ar.sh" 2>&1 | grep -v -E "ExperimentalWarning|trace-warnings"
