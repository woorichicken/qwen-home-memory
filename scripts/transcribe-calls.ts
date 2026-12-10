import { readdir } from "node:fs/promises";
import { basename, join } from "node:path";
import { MODELS, chatStream, toDataUrl } from "./qwen";

const AUDIO_DIR = "data/calls";
const OUTPUT_DIR = "corpus/calls";
const CALL_NAME = /^call-(\d{4})(\d{2})(\d{2})-(\d{2})(\d{2})$/;

const TRANSCRIBE_PROMPT = "이 통화 음성을 한국어로 들리는 그대로 받아써 줘. 설명 없이 받아쓴 글만.";

async function toMp3(audioPath: string): Promise<Uint8Array> {
  const ffmpeg = Bun.spawn(["ffmpeg", "-v", "error", "-i", audioPath, "-ar", "16000", "-ac", "1", "-f", "mp3", "pipe:1"], { stdout: "pipe" });
  const bytes = new Uint8Array(await new Response(ffmpeg.stdout).arrayBuffer());
  if ((await ffmpeg.exited) !== 0) throw new Error(`ffmpeg failed for ${audioPath}`);
  return bytes;
}

async function transcribe(audioPath: string): Promise<string> {
  const bytes = await toMp3(audioPath);
  return chatStream(MODELS.asr, [
    {
      role: "user",
      content: [
        { type: "input_audio", input_audio: { data: toDataUrl(bytes, "audio/mpeg"), format: "mp3" } },
        { type: "text", text: TRANSCRIBE_PROMPT },
      ],
    },
  ], { modalities: ["text"] });
}

function callHeader(name: string): string {
  const match = CALL_NAME.exec(name);
  if (!match) return `# 통화 ${name}`;
  const [, year, month, day, hour, minute] = match;
  return `# 가족 통화 받아쓰기 — ${year}-${month}-${day} ${hour}:${minute}`;
}

const audioFiles = (await readdir(AUDIO_DIR)).filter((file) => file.endsWith(".m4a")).sort();
for (const file of audioFiles) {
  const name = basename(file, ".m4a");
  const startedAt = performance.now();
  const transcript = await transcribe(join(AUDIO_DIR, file));
  const seconds = ((performance.now() - startedAt) / 1000).toFixed(1);
  const markdown = [
    "> 가상 데모 자료 — 실제 인물·기관과 무관",
    "",
    callHeader(name),
    "",
    `- 원본 음성: \`${AUDIO_DIR}/${file}\``,
    `- 받아쓰기: Qwen \`${MODELS.asr}\` (화자 구분 없음)`,
    "",
    transcript.trim(),
    "",
  ].join("\n");
  await Bun.write(join(OUTPUT_DIR, `${name}.md`), markdown);
  console.log(`${file} → ${OUTPUT_DIR}/${name}.md (${seconds}s, ${transcript.length}자)`);
}
