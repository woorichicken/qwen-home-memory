import { mkdir, readdir } from "node:fs/promises";
import { MODELS, chat, toDataUrl, type ChatMessage } from "./qwen";

const CLIPS_DIR = "data/clips";
const CLIP_FRAME_DIR = "media/frames";
const STORY_FILE = "data/story.md";
const OUTPUT_FILE = "corpus/scenes/home-cctv-video.md";
const CLIP_NAME = /^(C\d+)\.mp4$/;
const SCENE_ROW = /^\| (C\d+) \| (\d{2})-(\d{2})\((.)\) (\d{2}:\d{2}) \| ([^|]+) \|/;
const STORY_YEAR = "2026";
const FRAME_EVERY_SECONDS = 2;
const FRAME_LONG_EDGE = 768;

const SYSTEM_PROMPT = [
  "너는 혼자 사시는 어르신 집의 CCTV 기록원이다.",
  "프레임마다 [+N초] 라벨이 붙어 온다. 프레임마다 한 줄씩, 보이는 사실만 한국어로 짧게 쓴다.",
  "어르신의 자세(서 있음·걷는 중·앉음·주저앉음·쓰러짐·일어나는 중)와 손이 무엇을 짚는지, 조명을 꼭 적는다.",
  "비틀거리거나 벽을 짚으면 「휘청」, 주저앉거나 넘어지면 「주저앉음」을 쓰고 문장 앞에 「⚠」를 붙인다.",
  "화면의 날짜·시각 글자와 「AI 생성」 표시는 적지 않는다. 추측은 「~로 보임」.",
  "형식: [+N초] 설명  (다른 말은 쓰지 않는다)",
].join("\n");

async function run(command: string[]): Promise<string> {
  const child = Bun.spawn(command, { stdout: "pipe", stderr: "pipe" });
  const output = await new Response(child.stdout).text();
  if ((await child.exited) !== 0) throw new Error(`${command[0]} failed: ${await new Response(child.stderr).text()}`);
  return output;
}

async function extractFrames(clipPath: string, id: string): Promise<number[]> {
  const duration = Number(await run(["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", clipPath]));
  await mkdir(`${CLIP_FRAME_DIR}/home-${id}`, { recursive: true });
  const seconds: number[] = [];
  for (let t = 0; t <= duration - 1; t += FRAME_EVERY_SECONDS) {
    const out = `${CLIP_FRAME_DIR}/home-${id}/${String(t).padStart(4, "0")}.jpg`;
    await run(["ffmpeg", "-y", "-v", "error", "-ss", String(t), "-i", clipPath, "-frames:v", "1", "-vf", `scale=${FRAME_LONG_EDGE}:-2`, out]);
    seconds.push(t);
  }
  return seconds;
}

const scenes = new Map<string, { day: string; weekday: string; time: string; place: string }>();
for (const line of (await Bun.file(STORY_FILE).text()).split("\n")) {
  const row = SCENE_ROW.exec(line);
  if (row) scenes.set(row[1], { day: `${STORY_YEAR}-${row[2]}-${row[3]}`, weekday: row[4], time: row[5], place: row[6].trim() });
}

const clips = (await readdir(CLIPS_DIR).catch(() => [] as string[])).map((f) => CLIP_NAME.exec(f)).filter((m) => m !== null);
clips.sort((a, b) => Number(a[1].slice(1)) - Number(b[1].slice(1)));

const lines: string[] = [];
for (const [file, id] of clips) {
  const scene = scenes.get(id);
  if (!scene) continue;
  const seconds = await extractFrames(`${CLIPS_DIR}/${file}`, id);
  const content: ChatMessage["content"] = [];
  for (const second of seconds) {
    const bytes = new Uint8Array(await Bun.file(`${CLIP_FRAME_DIR}/home-${id}/${String(second).padStart(4, "0")}.jpg`).arrayBuffer());
    content.push({ type: "text", text: `[+${second}초]` });
    content.push({ type: "image_url", image_url: { url: toDataUrl(bytes, "image/jpeg") } });
  }
  const startedAt = performance.now();
  const reply = await chat(MODELS.vision, [{ role: "system", content: SYSTEM_PROMPT }, { role: "user", content }]);
  const frameLines = reply.split("\n").map((l) => l.trim()).filter((l) => l.startsWith("[+"));
  for (const frameLine of frameLines) {
    lines.push(`- ${scene.day}(${scene.weekday}) ${scene.time} · ${scene.place} CCTV 영상 ${id} ${frameLine}`);
  }
  console.log(`${id}: ${frameLines.length} frames (${((performance.now() - startedAt) / 1000).toFixed(1)}s)`);
}

await Bun.write(OUTPUT_FILE, [
  "> 가상 데모 자료 — 실제 인물·기관과 무관",
  "",
  "# 집 CCTV 영상 기록 — Qwen VL 이 영상 프레임에서 쓴 글",
  "",
  `- 영상: 시나리오 장면을 AI 로 만든 연출 영상(\`${CLIPS_DIR}/\`). 실제 촬영이 아니다.`,
  `- ${FRAME_EVERY_SECONDS}초마다 프레임을 뽑아 Qwen \`${MODELS.vision}\` 이 한 줄씩 썼다. [+N초] 는 영상 시작에서 지난 시간.`,
  "",
  ...lines,
  "",
].join("\n"));
console.log(`${lines.length} lines → ${OUTPUT_FILE}`);
