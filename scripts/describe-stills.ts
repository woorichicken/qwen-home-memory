import { readdir } from "node:fs/promises";
import { MODELS, chat, toDataUrl } from "./qwen";

const STILLS_DIR = "data/stills";
const STORY_FILE = "data/story.md";
const OUTPUT_FILE = "corpus/scenes/home-cctv.md";
const STILL_NAME = /^(C\d+)\.(png|jpg)$/;
const SCENE_ROW = /^\| (C\d+) \| (\d{2})-(\d{2})\((.)\) (\d{2}:\d{2}) \| ([^|]+) \|/;
const STORY_YEAR = "2026";

const PROMPT = [
  "너는 혼자 사시는 어르신 집의 CCTV 기록원이다. 이 정지 화면에 보이는 사실만 한국어 한두 문장으로 쓴다.",
  "어르신의 자세(서 있음·걷는 중·앉음·주저앉음·쓰러짐·일어나는 중)와 손이 무엇을 짚는지, 조명(어두움·불 켜짐)을 꼭 적는다.",
  "비틀거리거나 벽을 짚고 있으면 「휘청」, 바닥에 주저앉거나 넘어졌으면 「주저앉음」이라는 낱말을 쓰고 문장 앞에 「⚠」를 붙인다.",
  "약통·약·현관·신발처럼 돌봄에 중요한 물건이 보이면 적는다. 화면의 날짜·시각 글자와 「AI 생성」 표시는 적지 않는다. 추측은 「~로 보임」.",
].join("\n");

type SceneMeta = { day: string; weekday: string; time: string; place: string };

async function sceneMeta(): Promise<Map<string, SceneMeta>> {
  const map = new Map<string, SceneMeta>();
  for (const line of (await Bun.file(STORY_FILE).text()).split("\n")) {
    const row = SCENE_ROW.exec(line);
    if (row) map.set(row[1], { day: `${STORY_YEAR}-${row[2]}-${row[3]}`, weekday: row[4], time: row[5], place: row[6].trim() });
  }
  return map;
}

const meta = await sceneMeta();
const stills = (await readdir(STILLS_DIR).catch(() => [] as string[])).map((f) => STILL_NAME.exec(f)).filter((m) => m !== null);
stills.sort((a, b) => Number(a[1].slice(1)) - Number(b[1].slice(1)));

const lines: string[] = [];
for (const [file, id, ext] of stills) {
  const scene = meta.get(id);
  if (!scene) continue;
  const bytes = new Uint8Array(await Bun.file(`${STILLS_DIR}/${file}`).arrayBuffer());
  const startedAt = performance.now();
  const description = await chat(MODELS.vision, [
    { role: "system", content: PROMPT },
    { role: "user", content: [{ type: "image_url", image_url: { url: toDataUrl(bytes, ext === "png" ? "image/png" : "image/jpeg") } }] },
  ]);
  const text = description.replace(/\s+/g, " ").trim();
  lines.push(`- ${scene.day}(${scene.weekday}) ${scene.time} · ${scene.place} CCTV · 장면 ${id} — ${text}`);
  console.log(`${id} (${((performance.now() - startedAt) / 1000).toFixed(1)}s): ${text}`);
}

const markdown = [
  "> 가상 데모 자료 — 실제 인물·기관과 무관",
  "",
  "# 집 CCTV 장면 기록 — Qwen VL 이 정지 화면에서 쓴 글",
  "",
  `- 화면: 시나리오 장면을 AI 로 만든 연출 정지 그림(\`${STILLS_DIR}/\`). 실제 촬영이 아니다.`,
  `- 글: Qwen \`${MODELS.vision}\` 이 그림만 보고 쓴 장면 설명(미리 생성한 데이터). 날짜·시각·장소는 카메라 기록(장면표)에서 붙였다.`,
  "",
  ...lines,
  "",
].join("\n");
await Bun.write(OUTPUT_FILE, markdown);
console.log(`${lines.length} stills → ${OUTPUT_FILE}`);
