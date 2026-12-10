import { mkdir } from "node:fs/promises";
import { FRAME_DIR, FRAME_LONG_EDGE, VIDEOS, framePath, frameSeconds } from "./videos";

async function probeDuration(file: string): Promise<number> {
  const probe = Bun.spawn(["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", file], { stdout: "pipe" });
  const output = await new Response(probe.stdout).text();
  if ((await probe.exited) !== 0) throw new Error(`ffprobe failed for ${file}`);
  return Number.parseFloat(output.trim());
}

async function extractFrame(file: string, second: number, target: string): Promise<void> {
  const ffmpeg = Bun.spawn([
    "ffmpeg", "-v", "error", "-y", "-ss", String(second), "-i", file,
    "-frames:v", "1", "-vf", `scale=${FRAME_LONG_EDGE}:-2`, "-q:v", "4", target,
  ]);
  if ((await ffmpeg.exited) !== 0) throw new Error(`ffmpeg failed at ${second}s for ${file}`);
}

for (const video of VIDEOS) {
  if (!(await Bun.file(video.file).exists())) {
    console.log(`skip ${video.id}: ${video.file} not found`);
    continue;
  }
  await mkdir(`${FRAME_DIR}/${video.id}`, { recursive: true });
  const duration = await probeDuration(video.file);
  const seconds = frameSeconds(video, duration);
  for (const second of seconds) {
    const target = framePath(video.id, second);
    if (await Bun.file(target).exists()) continue;
    await extractFrame(video.file, second, target);
  }
  console.log(`${video.id}: ${seconds.length} frames (${duration.toFixed(1)}s video)`);
}
