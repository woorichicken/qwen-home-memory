#!/usr/bin/env bash
# Mac → Spark: syncs the screen (public/) and server code, then restarts the Spark screen server (scripts/remote/serve.sh).
# The demo corpus and index on Spark are not touched. WITH_DATA=1 also sends data/ (stills · clips · call audio),
# media/frames and cache/answers (replay recordings).
set -euo pipefail
cd "$(dirname "$0")/../.."
REMOTE="${SPARK_HOST:-spark-ts}"
ROOT="${AUTORAG_REMOTE_ROOT:-/home/lightsoft/jobs/qwen-home-memory}"
ssh "$REMOTE" "mkdir -p $ROOT/scripts $ROOT/media $ROOT/cache"
rsync -a --delete public/ "$REMOTE:$ROOT/public/"
rsync -a --delete server/ "$REMOTE:$ROOT/server/"
rsync -a server.ts package.json "$REMOTE:$ROOT/"
rsync -a scripts/qwen.ts "$REMOTE:$ROOT/scripts/qwen.ts"
rsync -a scripts/remote/serve.sh scripts/remote/vs.sh "$REMOTE:$ROOT/"
if [ "${WITH_DATA:-0}" = "1" ]; then
  rsync -a data/ "$REMOTE:$ROOT/data/"
  rsync -a media/frames/ "$REMOTE:$ROOT/media/frames/"
  rsync -a cache/answers/ "$REMOTE:$ROOT/cache/answers/"
fi
ssh "$REMOTE" "$ROOT/serve.sh"
