import { readdir } from "node:fs/promises";
import { MODELS, chat, toDataUrl, type ChatMessage } from "./qwen";
import { FRAME_DIR, VIDEOS, formatOffset, framePath } from "./videos";

const FRAMES_PER_CALL = 6;
const SCENE_DIR = "corpus/scenes";

const SYSTEM_PROMPT = [
  "너는 어르신 돌봄용 실내 CCTV 기록원이다.",
  "프레임마다 [MM:SS] 라벨이 붙어 온다. 프레임마다 한 줄씩, 보이는 사실만 한국어로 짧게 쓴다.",
  "사람의 자세(서 있음·앉음·기댐·숙임·주저앉음·쓰러짐·일어남)와 손이 무엇을 짚는지를 꼭 적는다.",
  "넘어짐·주저앉음·비틀거림이 보이면 문장 앞에 「⚠」를 붙인다. 추측은 「~로 보임」으로 쓴다.",
  "형식: [MM:SS] 설명  (다른 말은 쓰지 않는다)",
].join("\n");

async function describeBatch(videoId: string, seconds: number[]): Promise<string[]> {
  const content: ChatMessage["content"] = [];
  for (const second of seconds) {
    const bytes = new Uint8Array(await Bun.file(framePath(videoId, second)).arrayBuffer());
    content.push({ type: "text", text: `[${formatOffset(second)}]` });
    content.push({ type: "image_url", image_url: { url: toDataUrl(bytes, "image/jpeg") } });
  }
  const reply = await chat(MODELS.vision, [
    { role: "system", content: SYSTEM_PROMPT },
    { role: "user", content },
  ]);
  return reply.split("\n").map((line) => line.trim()).filter((line) => line.startsWith("["));
}

for (const video of VIDEOS) {
  const frameFiles = await readdir(`${FRAME_DIR}/${video.id}`).catch(() => [] as string[]);
  const seconds = frameFiles.filter((f) => f.endsWith(".jpg")).map((f) => Number.parseInt(f, 10)).sort((a, b) => a - b);
  if (seconds.length === 0) {
    console.log(`skip ${video.id}: no frames — run scripts/extract-frames.ts first`);
    continue;
  }
  const lines: string[] = [];
  const startedAt = performance.now();
  for (let i = 0; i < seconds.length; i += FRAMES_PER_CALL) {
    const batch = seconds.slice(i, i + FRAMES_PER_CALL);
    lines.push(...(await describeBatch(video.id, batch)));
    console.log(`${video.id}: ${Math.min(i + FRAMES_PER_CALL, seconds.length)}/${seconds.length} frames`);
  }
  const markdown = [
    `# 영상 장면 기록 — ${video.id}`,
    "",
    `- 장소: ${video.place}`,
    `- 출처: ${video.credit}`,
    `- 만든 방법: ffmpeg 로 프레임(${seconds.length}장)을 뽑고 Qwen \`${MODELS.vision}\` 이 프레임마다 쓴 장면 설명(미리 생성한 데이터)`,
    "- 시각 표기: [분:초] = 영상 시작부터 지난 시간",
    "",
    ...lines.map((line) => `- ${line}`),
    "",
  ].join("\n");
  await Bun.write(`${SCENE_DIR}/${video.id}.md`, markdown);
  console.log(`${video.id}: ${lines.length} lines → ${SCENE_DIR}/${video.id}.md (${((performance.now() - startedAt) / 1000).toFixed(1)}s)`);
}
