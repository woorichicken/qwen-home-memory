#!/usr/bin/env bash
# 핵심 기능 스모크 — 스파크 시연 서버에 읽기 요청만 보낸다(재시작·ingest 없음).
# 사용: tests/smoke-api.sh <출력 폴더>   결과는 폴더 안 *.log / *.sse 로 남는다.
set -u
BASE="${BASE:-http://100.67.134.61:4310}"
OUT="${1:?출력 폴더}"
mkdir -p "$OUT"
enc() { python3 -c 'import sys,urllib.parse;print(urllib.parse.quote(sys.argv[1]))' "$1"; }

# 1) 다시 보기 3문항
i=0
for q in "엄마 이번 주에 넘어진 적 있어?" "어지럽다고 한 날 밤 영상에 무슨 일이 있었어?" "엄마 지난주에 약 제때 드셨어?"; do
  i=$((i+1)); s=$(date +%s)
  curl -s -N -m 120 "$BASE/api/ask?mode=replay&q=$(enc "$q")" > "$OUT/replay$i.sse"
  echo "replay$i exit=$? sec=$(( $(date +%s)-s )) q=$q" >> "$OUT/run.log"
done

# 3) 신호 + 신호 근거 그림
s=$(date +%s); curl -s -m 30 "$BASE/api/signals" > "$OUT/signals.json"; echo "signals exit=$? sec=$(( $(date +%s)-s ))" >> "$OUT/run.log"
python3 -c 'import json,sys;[print(x["id"]) for x in json.load(open(sys.argv[1]))]' "$OUT/signals.json" > "$OUT/signal-ids.txt"
while IFS= read -r id; do
  code=$(curl -s -m 60 -o "$OUT/problem-$id.json" -w "%{http_code}" "$BASE/api/signals/$id/problem")
  echo "problem $id http=$code" >> "$OUT/run.log"
done < "$OUT/signal-ids.txt"

# 4) 영상 직접 찾기
s=$(date +%s); curl -s -m 120 "$BASE/api/visual-search?q=$(enc "사람이 바닥에 넘어진 장면")" > "$OUT/visual.json"
echo "visual exit=$? sec=$(( $(date +%s)-s ))" >> "$OUT/run.log"

# 5) overview
curl -s -m 30 "$BASE/api/overview" > "$OUT/overview.json"; echo "overview exit=$?" >> "$OUT/run.log"
echo "ALLDONE" >> "$OUT/run.log"
