#!/usr/bin/env bash
# Runs on Spark. Reads the search text as one NUL-terminated word from stdin (never on a command line) and runs
# a retrieve against the native-multimodal (GPU) index that embeds the video and image files themselves.
set -euo pipefail
VISUAL_ROOT="${VISUAL_ROOT:-/home/lightsoft/jobs/autorag-av-1210/gpu}"
cd "$VISUAL_ROOT"
source ../env.sh >/dev/null 2>&1
export HF_HOME="$VISUAL_ROOT/hf"
IFS= read -r -d '' QUERY || true
exec autorag --config config.json lite retrieve "$QUERY" --top-k 5 --json
