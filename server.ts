import { resolve } from "node:path";
import { MODELS, chat } from "./scripts/qwen";
import { detectSignals } from "./server/signals";
import { loadEvents, type HomeEvent } from "./server/sources";

const PORT = Number(process.env.PORT ?? 4310);
const AUTORAG_BIN = process.env.AUTORAG_BIN ?? `${process.env.HOME}/.bun/bin/autorag`;
const AUTORAG_CONFIG = resolve(".autorag/config.json");
const AUTORAG_REMOTE = process.env.AUTORAG_REMOTE ?? "";
const AUTORAG_REMOTE_ROOT = process.env.AUTORAG_REMOTE_ROOT ?? "/home/lightsoft/jobs/qwen-home-memory";
const REPO_ROOT = resolve(".");
const STORY_CONTEXT = "(기준: 오늘은 2026-12-08. 가족 기록은 2026-12-01~12-07 한 주이고 「엄마」는 혼자 사시는 어머니. 장면 기록 aihub167-fall 은 엄마 집이 아닌 공용 실내에서 찍은 시험 영상이다.)";
const KEY = process.env.QWEN_API_KEY ?? "";
const REDACTED = "[redacted]";

const redact = (text: string) =>
  (KEY ? text.split(KEY).join(REDACTED) : text).split(REPO_ROOT + "/").join("").split(AUTORAG_REMOTE_ROOT + "/").join("");

function spawnAutorag(args: string[]) {
  if (!AUTORAG_REMOTE) {
    return Bun.spawn([AUTORAG_BIN, "--config", AUTORAG_CONFIG, ...args], { stdout: "pipe", stderr: "pipe", env: process.env });
  }
  const nulSeparatedArgs = new TextEncoder().encode(args.map((a) => `${a}\0`).join(""));
  return Bun.spawn(["ssh", "-o", "BatchMode=yes", AUTORAG_REMOTE, `${AUTORAG_REMOTE_ROOT}/ar.sh`], {
    stdin: nulSeparatedArgs,
    stdout: "pipe",
    stderr: "pipe",
  });
}

let eventsCache: HomeEvent[] | undefined;
async function events(): Promise<HomeEvent[]> {
  eventsCache ??= await loadEvents();
  return eventsCache;
}

function sse(event: string, data: unknown): Uint8Array {
  return new TextEncoder().encode(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);
}

function askStream(question: string, request: Request): Response {
  const startedAt = Date.now();
  const args = ["search", `${question}\n${STORY_CONTEXT}`, "--json"];
  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      const child = spawnAutorag(args);
      request.signal.addEventListener("abort", () => child.kill());
      controller.enqueue(sse("start", { command: `autorag search "${question}" --json`, model: MODELS.text, host: AUTORAG_REMOTE || "local" }));

      let pending = "";
      let partialLine = "";
      const decoder = new TextDecoder();
      for await (const chunk of child.stdout) {
        const lines = (partialLine + decoder.decode(chunk, { stream: true })).split("\n");
        partialLine = lines.pop() ?? "";
        for (const line of lines) {
          pending += `${line}\n`;
          try {
            controller.enqueue(sse("agent", JSON.parse(redact(pending))));
            pending = "";
          } catch {
            // the agent pretty-prints its final objects across many lines; keep reading until the object closes
          }
        }
      }
      const exitCode = await child.exited;
      const stderr = redact(await new Response(child.stderr).text());
      const errorLines = stderr.split("\n").filter((l) => l && !/ExperimentalWarning|trace-warnings/.test(l));
      controller.enqueue(sse("done", { exitCode, seconds: Math.round((Date.now() - startedAt) / 1000), stderr: errorLines.slice(-5) }));
      controller.close();
    },
  });
  return new Response(stream, { headers: { "Content-Type": "text/event-stream", "Cache-Control": "no-cache" } });
}

const DEMO_TODAY = "2026-12-07";
const MED_SLOT = /(아침|저녁)\s?약/;
const TOOK = /먹었/;

function todayMeds(kakaoToday: HomeEvent[]) {
  const taken: Record<"아침" | "저녁", HomeEvent | null> = { 아침: null, 저녁: null };
  let askedSlot: "아침" | "저녁" | null = null;
  for (const e of kakaoToday) {
    const slot = MED_SLOT.exec(e.text)?.[1] as "아침" | "저녁" | undefined;
    if (e.who !== "엄마") { if (slot) askedSlot = slot; continue; }
    const answeredSlot = slot ?? askedSlot;
    if (answeredSlot && TOOK.test(e.text) && !taken[answeredSlot]) taken[answeredSlot] = e;
  }
  return { morning: taken.아침, evening: taken.저녁 };
}
const STILL_ID = /\b(C\d+)\b/;

async function countLines(path: string, pattern: RegExp): Promise<number> {
  return (await Bun.file(path).text()).split("\n").filter((l) => pattern.test(l)).length;
}

async function overview() {
  const all = await events();
  const signals = detectSignals(all);
  const today = all.filter((e) => e.day === DEMO_TODAY);
  const scenes = all.filter((e) => e.kind === "scene");
  const lastScene = scenes.at(-1);
  const lastCall = all.filter((e) => e.kind === "call").at(-1);
  const docFiles = [...new Bun.Glob("*.md").scanSync("corpus/docs")];
  return {
    today: DEMO_TODAY,
    sources: {
      kakaoLines: await countLines("corpus/kakao/가족방.txt", /^\[[^\]]+\] \[(오전|오후)/),
      calls: all.filter((e) => e.kind === "call").length,
      docs: docFiles.length,
      scenes: scenes.length,
      videoFrames: all.filter((e) => e.kind === "video").length,
    },
    signals: { total: signals.length, red: signals.filter((s) => s.severity === "red").length, titles: signals.map((s) => ({ title: s.title, severity: s.severity })) },
    meds: todayMeds(today.filter((e) => e.kind === "kakao")),
    lastScene: lastScene ? { ...lastScene, stillId: STILL_ID.exec(lastScene.who ?? "")?.[1] ?? STILL_ID.exec(lastScene.text)?.[1] } : null,
    lastCall: lastCall ? { ...lastCall, audio: lastCall.ref.replace(/^corpus\/calls\/(.+)\.md:\d+$/, "/calls/$1.m4a") } : null,
  };
}

const summaryCache = new Map<string, string>();
async function summarize(range: string): Promise<string> {
  const cached = summaryCache.get(range);
  if (cached) return cached;
  const all = await events();
  const picked = range === "week" ? all.filter((e) => e.day >= "2026-12-01") : all.filter((e) => e.day === range);
  const lines = picked.map((e) => `${e.at.replace("T", " ")} [${e.kind}${e.who ? `·${e.who}` : ""}] ${e.text} (${e.ref})`);
  const summary = await chat(MODELS.text, [
    {
      role: "system",
      content: "너는 혼자 사시는 어머니를 돌보는 가족을 돕는다. 주어진 기록(카톡·통화·CCTV 장면·요양보호사 일지·진료 문서)만 근거로, 평소와 다른 점 위주로 3~5줄 한국어 요약을 쓴다. 각 줄 끝에 근거 파일:줄을 괄호로 붙인다. 없는 사실은 쓰지 않는다.",
    },
    { role: "user", content: `${range === "week" ? "한 주(12-01~12-07)" : range} 기록:\n${lines.join("\n")}` },
  ]);
  summaryCache.set(range, summary);
  return summary;
}

Bun.serve({
  port: PORT,
  idleTimeout: 255,
  async fetch(request) {
    const url = new URL(request.url);
    if (url.pathname === "/") return new Response(Bun.file("public/index.html"));
    if (url.pathname === "/api/events") return Response.json(await events());
    if (url.pathname === "/api/overview") return Response.json(await overview());
    const callAudio = /^\/calls\/(call-\d{8}-\d{4}\.m4a)$/.exec(url.pathname);
    if (callAudio) return new Response(Bun.file(`data/calls/${callAudio[1]}`), { headers: { "Content-Type": "audio/mp4" } });
    if (url.pathname === "/api/signals") return Response.json(detectSignals(await events()));
    if (url.pathname === "/api/ask") {
      const question = url.searchParams.get("q")?.trim();
      if (!question) return new Response("q is required", { status: 400 });
      return askStream(question, request);
    }
    if (url.pathname === "/api/summary") {
      try {
        return Response.json({ model: MODELS.text, summary: await summarize(url.searchParams.get("range") ?? "week") });
      } catch (error) {
        return Response.json({ error: redact(String(error)) }, { status: 502 });
      }
    }
    const sceneFile = /^\/api\/scenes\/(aihub167-fall|home-cctv|home-cctv-video)$/.exec(url.pathname);
    if (sceneFile) {
      const file = Bun.file(`corpus/scenes/${sceneFile[1]}.md`);
      return (await file.exists()) ? new Response(file, { headers: { "Content-Type": "text/plain; charset=utf-8" } }) : new Response("", { status: 404 });
    }
    const clip = /^\/clips\/(C\d+\.mp4)$/.exec(url.pathname);
    if (clip) {
      const file = Bun.file(`data/clips/${clip[1]}`);
      return (await file.exists()) ? new Response(file, { headers: { "Content-Type": "video/mp4" } }) : new Response("not found", { status: 404 });
    }
    const still = /^\/stills\/(C\d+\.(?:png|jpg))$/.exec(url.pathname);
    if (still) {
      const file = Bun.file(`data/stills/${still[1]}`);
      return (await file.exists()) ? new Response(file) : new Response("not found", { status: 404 });
    }
    const frame = /^\/frames\/([a-z0-9-]+)\/(\d{4})\.jpg$/.exec(url.pathname);
    if (frame) {
      const file = Bun.file(`media/frames/${frame[1]}/${frame[2]}.jpg`);
      return (await file.exists()) ? new Response(file) : new Response("not found", { status: 404 });
    }
    if (url.pathname === "/api/source") {
      const path = url.searchParams.get("path") ?? "";
      if (!/^corpus\/[^.][^]*\.(md|txt)$/.test(path) || path.includes("..")) return new Response("bad path", { status: 400 });
      return new Response(Bun.file(path), { headers: { "Content-Type": "text/plain; charset=utf-8" } });
    }
    return new Response("not found", { status: 404 });
  },
});

console.log(`qwen-home-memory on http://localhost:${PORT}`);
