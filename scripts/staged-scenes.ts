import { rm } from "node:fs/promises";
const STORY_FILE = "data/story.md";
const OUTPUT_FILE = "corpus/scenes/home-cctv-staged.md";
const SCENE_ROW = /^\| (C\d+) \| (\d{2})-(\d{2})\((.)\) (\d{2}:\d{2}) \| ([^|]+) \| [^|]+ \| ([^|]+) \|/;
const STORY_YEAR = "2026";

const VL_SCENES_FILE = "corpus/scenes/home-cctv.md";
const VL_SCENE_ID = /장면 (C\d+) —/;
const vlFile = Bun.file(VL_SCENES_FILE);
const describedByVl = new Set(
  (await vlFile.exists() ? await vlFile.text() : "").split("\n").map((l) => VL_SCENE_ID.exec(l)?.[1]).filter(Boolean),
);
const rows = (await Bun.file(STORY_FILE).text()).split("\n").map((line) => SCENE_ROW.exec(line)).filter((m) => m !== null)
  .filter((m) => !describedByVl.has(m[1]));

const lines = rows.map(([, id, month, day, weekday, time, place, what]) =>
  `- ${STORY_YEAR}-${month}-${day}(${weekday}) ${time} · ${place.trim()} CCTV · 장면 ${id} — ${what.trim()}`,
);

const markdown = [
  "> 가상 데모 자료 — 실제 인물·기관과 무관",
  "",
  "# 집 CCTV 장면 기록 — 연출 장면 설명 (영상 대기 · 미리 작성)",
  "",
  "- 이 장면들은 아직 영상 파일이 없다. 시나리오(`data/story.md`)의 장면 설명을 글로 미리 적어 둔 것이다.",
  "- 영상이 생기면 `scripts/extract-frames.ts` → `scripts/describe-video.ts` 로 Qwen VL 이 같은 형식의 기록을 만든다.",
  "- 카메라: 천장 모서리 고정 CCTV(부엌·현관·복도·욕실 앞·거실)",
  "",
  ...lines,
  "",
].join("\n");

if (lines.length === 0) {
  await rm(OUTPUT_FILE, { force: true });
} else {
  await Bun.write(OUTPUT_FILE, markdown);
}
console.log(`${rows.length} staged scenes → ${OUTPUT_FILE} (skipped ${describedByVl.size} described by Qwen VL)`);
