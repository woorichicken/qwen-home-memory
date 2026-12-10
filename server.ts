import { resolve } from "node:path";
import { MODELS, chat } from "./scripts/qwen";
import { detectSignals } from "./server/signals";
import { loadEvents, type HomeEvent } from "./server/sources";
import { getJob, listJobs, startIngest, type IngestKind } from "./server/ingest";

const PORT = Number(process.env.PORT ?? 4310);
const AUTORAG_BIN = process.env.AUTORAG_BIN ?? `${process.env.HOME}/.bun/bin/autorag`;
const AUTORAG_CONFIG = resolve(".autorag/config.json");
const AUTORAG_REMOTE = process.env.AUTORAG_REMOTE ?? "";
const AUTORAG_REMOTE_ROOT = process.env.AUTORAG_REMOTE_ROOT ?? "/home/lightsoft/jobs/qwen-home-memory";
const REPO_ROOT = resolve(".");
const KEY = process.env.QWEN_API_KEY ?? "";
const REDACTED = "[redacted]";

const redact = (text: string) =>
  (KEY ? text.split(KEY).join(REDACTED) : text).split(REPO_ROOT + "/").join("").split(AUTORAG_REMOTE_ROOT + "/").join("");

function spawnAutorag(args: string[], useRemote: boolean) {
  if (!useRemote) {
    return Bun.spawn([AUTORAG_BIN, "--config", AUTORAG_CONFIG, ...args], { stdout: "pipe", stderr: "pipe", env: process.env });
  }
  const nulSeparatedArgs = new TextEncoder().encode(args.map((a) => `${a}\0`).join(""));
  return Bun.spawn(["ssh", "-o", "BatchMode=yes", AUTORAG_REMOTE, `${AUTORAG_REMOTE_ROOT}/ar.sh`], {
    stdin: nulSeparatedArgs,
    stdout: "pipe",
    stderr: "pipe",
  });
}

const WEEK_DAYS = 7;
const DAY_MS = 86_400_000;
const HOME_KINDS = new Set(["kakao", "call", "scene", "visit", "doc"]);
const shiftDay = (day: string, days: number) => new Date(Date.parse(`${day}T00:00:00Z`) + days * DAY_MS).toISOString().slice(0, 10);

type Timeline = { today: string; weekFrom: string; days: string[] };
let eventsCache: HomeEvent[] | undefined;
let timeline: Timeline = { today: "", weekFrom: "", days: [] };

async function events(): Promise<HomeEvent[]> {
  if (!eventsCache) {
    eventsCache = await loadEvents();
    const today = eventsCache.filter((e) => HOME_KINDS.has(e.kind)).map((e) => e.day).sort().at(-1) ?? new Date().toISOString().slice(0, 10);
    const weekFrom = shiftDay(today, 1 - WEEK_DAYS);
    timeline = { today, weekFrom, days: Array.from({ length: WEEK_DAYS }, (_, i) => shiftDay(weekFrom, i)) };
  }
  return eventsCache;
}

function invalidateEvents() {
  eventsCache = undefined;
  summaryCache.clear();
}

const INGEST_KINDS = new Set<IngestKind>(["kakao", "call", "doc", "frame"]);
const INGEST_MAX_BYTES = 40 * 1024 * 1024;

const INGEST_ENABLED = process.env.INGEST === "1";
const VISUAL_SEARCH_ENABLED = process.env.VISUAL_SEARCH === "1";
const VISUAL_SEARCH_SCRIPT = process.env.VISUAL_SEARCH_SCRIPT ?? "/home/lightsoft/jobs/qhm-ingest-test/vs.sh";
const VISUAL_SEARCH_ENGINE = "AutoRAG native-multimodal(google/embeddinggemma-2) · 스파크 GPU";
const VISUAL_RANGE = /(\d+):(\d{2})–(\d+):(\d{2})/;
const AIHUB_CLIP = /^aihub167-fall-(\d+)-\d+\.mp4$/;
const HOME_CLIP_FILE = /^(C\d+)\.mp4$/;
const STILL_FILE = /^C\d+\.(png|jpg)$/;
const MULTIMODAL_TEST_IMAGES = new Set(["bathroom-ir.jpg", "kitchen-day.jpg"]);

type VisualHit = { rank: number; file: string; kind: "video" | "image"; startSec: number | null; endSec: number | null; range: string | null; score: number; preview: string | null };

function visualPreview(file: string, startSec: number | null): string | null {
  const aihub = AIHUB_CLIP.exec(file);
  if (aihub) return `/frames/aihub167-fall/${String(Number(aihub[1]) + (startSec ?? 0)).padStart(4, "0")}.jpg`;
  const home = HOME_CLIP_FILE.exec(file);
  if (home) return `/frames/home-${home[1]}/${String(startSec ?? 0).padStart(4, "0")}.jpg`;
  if (STILL_FILE.test(file)) return `/stills/${file}`;
  if (MULTIMODAL_TEST_IMAGES.has(file)) return `/mm/${file}`;
  return null;
}

async function visualSearch(query: string): Promise<{ query: string; engine: string; seconds: number; results: VisualHit[] }> {
  const startedAt = performance.now();
  const command = AUTORAG_REMOTE ? ["ssh", "-o", "BatchMode=yes", "-o", "ConnectTimeout=5", AUTORAG_REMOTE, VISUAL_SEARCH_SCRIPT] : [VISUAL_SEARCH_SCRIPT];
  const child = Bun.spawn(command, {
    stdin: new TextEncoder().encode(`${query}\0`),
    stdout: "pipe",
    stderr: "pipe",
  });
  const [stdout, code] = await Promise.all([new Response(child.stdout).text(), child.exited]);
  if (code !== 0) throw new Error(`visual search exit ${code}`);
  const parsed = JSON.parse(stdout) as { results: { number: number; score: number; content: string; metadata: { virtualPath: string; mirrorKind?: string; startSec?: number } }[] };
  const results = parsed.results.map((r): VisualHit => {
    const file = r.metadata.virtualPath.replace(/^\/corpus\//, "");
    const range = VISUAL_RANGE.exec(r.content);
    const startSec = range ? Number(range[1]) * 60 + Number(range[2]) : r.metadata.startSec ?? null;
    const endSec = range ? Number(range[3]) * 60 + Number(range[4]) : null;
    return {
      rank: r.number,
      file,
      kind: r.metadata.mirrorKind === "image" ? "image" : "video",
      startSec,
      endSec,
      range: range ? `${range[1]}:${range[2]}–${range[3]}:${range[4]}` : null,
      score: Math.round(r.score * 1000) / 1000,
      preview: visualPreview(file, startSec),
    };
  });
  return { query, engine: VISUAL_SEARCH_ENGINE, seconds: Math.round((performance.now() - startedAt) / 100) / 10, results };
}

async function ingestRequest(request: Request): Promise<Response> {
  if (!INGEST_ENABLED) return Response.json({ error: "이 서버는 시연 색인을 지키려고 새 기록 넣기를 꺼 두었습니다 (INGEST=1 로 켬)" }, { status: 403 });
  const form = await request.formData().catch(() => null);
  const kind = String(form?.get("kind") ?? "") as IngestKind;
  const file = form?.get("file");
  if (!INGEST_KINDS.has(kind)) return Response.json({ error: "kind 는 kakao · call · doc · frame 중 하나" }, { status: 400 });
  if (!(file instanceof File)) return Response.json({ error: "file 이 필요합니다" }, { status: 400 });
  if (file.size > INGEST_MAX_BYTES) return Response.json({ error: "40MB 이하만 받습니다" }, { status: 413 });
  const job = startIngest(kind, file, { at: String(form?.get("at") ?? ""), place: String(form?.get("place") ?? ""), title: String(form?.get("title") ?? ""), party: String(form?.get("party") ?? "").slice(0, 40) }, {
    countEvents: async (k) => (await events()).filter((e) => e.kind === k).length,
    invalidate: invalidateEvents,
    remote: AUTORAG_REMOTE,
    remoteRoot: AUTORAG_REMOTE_ROOT,
    remoteReachable,
    autoragBin: AUTORAG_BIN,
    autoragConfig: AUTORAG_CONFIG,
  });
  return Response.json(job, { status: 202 });
}

const storyContext = () =>
  `(기준: 오늘은 ${shiftDay(timeline.today, 1)}. 가족 기록은 ${timeline.weekFrom}~${timeline.today.slice(5)} 한 주이고 「엄마」는 혼자 사시는 어머니. 장면 기록 aihub167-fall 은 엄마 집이 아닌 공용 실내에서 찍은 시험 영상이다.)`;

function sse(event: string, data: unknown): Uint8Array {
  return new TextEncoder().encode(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);
}

const FEEDBACK_LOADER = `<script type="module">import("/feedback.js").then(async (kit) => kit.mountFeedback(await (await fetch("/api/feedback-config")).json()));</script>`;
const ANSWER_CACHE_DIR = "cache/answers";
const DEMO_CACHE = process.env.DEMO_CACHE ?? "auto";
const REACHABILITY_TTL_MS = 30_000;
const REPLAY_SPEEDUP = 10;
const REPLAY_MAX_GAP_MS = 150;
const PLAYBACK_TARGET_MS = 25_000;
const PLAYBACK_MAX_GAP_MS = 1_500;
let reachability = { checkedAt: 0, ok: false };

async function remoteReachable(): Promise<boolean> {
  if (!AUTORAG_REMOTE) return false;
  if (Date.now() - reachability.checkedAt < REACHABILITY_TTL_MS) return reachability.ok;
  const probe = Bun.spawn(["ssh", "-o", "BatchMode=yes", "-o", "ConnectTimeout=3", AUTORAG_REMOTE, "true"], { stdout: "ignore", stderr: "ignore" });
  reachability = { checkedAt: Date.now(), ok: (await probe.exited) === 0 };
  return reachability.ok;
}

function cacheFile(question: string): string {
  const key = new Bun.CryptoHasher("sha1").update(question.trim()).digest("hex").slice(0, 16);
  return `${ANSWER_CACHE_DIR}/${key}.json`;
}

type RecordedEvent = { event: string; data: unknown; ms: number };
type Recording = { question: string; recordedAt: string; host: string; events: RecordedEvent[] };
type AskMode = "live" | "cache" | "replay";

const recordedSeconds = (recording: Recording) => {
  const done = recording.events.find((e) => e.event === "done")?.data as { seconds?: number } | undefined;
  return done?.seconds ?? Math.round((recording.events.at(-1)?.ms ?? 0) / 1000);
};

async function replays() {
  const files = [...new Bun.Glob(`${ANSWER_CACHE_DIR}/*.json`).scanSync()];
  const recordings = await Promise.all(files.map(async (f) => (await Bun.file(f).json()) as Recording));
  return recordings.map((r) => ({ question: r.question, recordedAt: r.recordedAt, host: r.host, seconds: recordedSeconds(r) }));
}

function playbackStream(recording: Recording): Response {
  const originalSeconds = recordedSeconds(recording);
  const lastMs = recording.events.at(-1)?.ms ?? 1;
  const scale = PLAYBACK_TARGET_MS / lastMs;
  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      let previousMs = 0;
      for (const { event, data, ms } of recording.events) {
        await Bun.sleep(Math.min((ms - previousMs) * scale, PLAYBACK_MAX_GAP_MS));
        previousMs = ms;
        const replayed = event === "start"
          ? { ...(data as object), host: `다시 보기 · ${recording.host} ${recording.recordedAt} 실행`, replay: { originalSeconds, recordedAt: recording.recordedAt, host: recording.host } }
          : data && typeof data === "object" ? { ...(data as object), replayMs: ms } : data;
        controller.enqueue(sse(event, replayed));
      }
      controller.close();
    },
  });
  return new Response(stream, { headers: { "Content-Type": "text/event-stream", "Cache-Control": "no-cache" } });
}

async function askStream(question: string, request: Request, forceCache: boolean): Promise<Response> {
  const startedAt = Date.now();
  await events();
  const args = ["search", `${question}\n${storyContext()}`, "--json"];
  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      const cached = Bun.file(cacheFile(question));
      const remoteOk = await remoteReachable();
      const useCache = (await cached.exists()) && (forceCache || DEMO_CACHE === "always" || (DEMO_CACHE === "auto" && AUTORAG_REMOTE !== "" && !remoteOk));
      if (useCache) {
        const recording = await cached.json() as { recordedAt: string; host: string; events: RecordedEvent[] };
        let previousMs = 0;
        for (const { event, data, ms } of recording.events) {
          await Bun.sleep(Math.min((ms - previousMs) / REPLAY_SPEEDUP, REPLAY_MAX_GAP_MS));
          previousMs = ms;
          const replayed = event === "start"
            ? { ...(data as object), host: `캐시 · ${recording.recordedAt} ${recording.host} 에서 미리 돌린 답` }
            : data;
          controller.enqueue(sse(event, replayed));
        }
        controller.close();
        return;
      }

      const host = remoteOk ? AUTORAG_REMOTE : AUTORAG_REMOTE ? "local (원격 엔진 연결 안 됨 → 맥북 색인)" : "local";
      const recorded: RecordedEvent[] = [];
      const send = (event: string, data: unknown) => {
        recorded.push({ event, data, ms: Date.now() - startedAt });
        controller.enqueue(sse(event, data));
      };
      const child = spawnAutorag(args, remoteOk);
      request.signal.addEventListener("abort", () => child.kill());
      send("start", { command: `autorag search "${question}" --json`, model: MODELS.text, host });

      let pending = "";
      let partialLine = "";
      const decoder = new TextDecoder();
      for await (const chunk of child.stdout) {
        const lines = (partialLine + decoder.decode(chunk, { stream: true })).split("\n");
        partialLine = lines.pop() ?? "";
        for (const line of lines) {
          pending += `${line}\n`;
          try {
            send("agent", JSON.parse(redact(pending)));
            pending = "";
          } catch {
            // the agent pretty-prints its final objects across many lines; keep reading until the object closes
          }
        }
      }
      const exitCode = await child.exited;
      const stderr = redact(await new Response(child.stderr).text());
      const errorLines = stderr.split("\n").filter((l) => l && !/ExperimentalWarning|trace-warnings/.test(l));
      send("done", { exitCode, seconds: Math.round((Date.now() - startedAt) / 1000), stderr: errorLines.slice(-5) });
      controller.close();
      if (exitCode === 0) {
        const recordedAt = new Date().toLocaleString("sv-SE", { timeZone: "Asia/Seoul" }).slice(5, 16);
        await Bun.write(cacheFile(question), JSON.stringify({ question, recordedAt, host, events: recorded }, null, 1));
      }
    },
  });
  return new Response(stream, { headers: { "Content-Type": "text/event-stream", "Cache-Control": "no-cache" } });
}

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

const STILL_FILE_EXTENSIONS = ["png", "jpg"];
const LAST_INDEX_FILE = ".autorag/last-index.json";
const REMOTE_CONFIG_FILE = ".autorag/remote-config.json";
const AIHUB_FRAME_DIR = "aihub167-fall";
const HOME_CLIP_LABEL = /(C\d+) 영상 \+(\d+)초/;
const AIHUB_LABEL = /시험 영상 (\d{2}):(\d{2})/;

async function stillPath(id: string): Promise<string | null> {
  for (const ext of STILL_FILE_EXTENSIONS) if (await Bun.file(`data/stills/${id}.${ext}`).exists()) return `/stills/${id}.${ext}`;
  return null;
}

export async function mediaFor(e: HomeEvent): Promise<{ src: string; warn: boolean; label: string } | null> {
  const warn = e.text.includes("⚠");
  if (e.kind === "scene") {
    const id = STILL_ID.exec(e.who ?? "")?.[1];
    const src = id ? await stillPath(id) : null;
    return src && id ? { src, warn, label: id } : null;
  }
  const clip = HOME_CLIP_LABEL.exec(e.label ?? "");
  if (clip) return { src: `/frames/home-${clip[1]}/${clip[2].padStart(4, "0")}.jpg`, warn, label: `${clip[1]} +${clip[2]}초` };
  const aihub = AIHUB_LABEL.exec(e.label ?? "");
  if (aihub) return { src: `/frames/${AIHUB_FRAME_DIR}/${String(Number(aihub[1]) * 60 + Number(aihub[2])).padStart(4, "0")}.jpg`, warn, label: `${aihub[1]}:${aihub[2]}` };
  return null;
}

async function signalsWithMedia() {
  return Promise.all(detectSignals(await events()).map(async (signal) => ({
    ...signal,
    evidence: await Promise.all(signal.evidence.map(async (e) => ({ ...e, media: await mediaFor(e) }))),
  })));
}

async function problemFor(signalId: string) {
  const signal = (await signalsWithMedia()).find((s) => s.id === signalId);
  if (!signal) return null;
  const hit = signal.evidence.find((e) => e.media?.warn) ?? signal.evidence.find((e) => e.media) ?? signal.evidence[0] ?? null;
  return { id: signal.id, title: signal.title, severity: signal.severity, usual: signal.usual, thisWeek: signal.thisWeek, hit };
}

async function lastIndexedAt(): Promise<{ at: string; engine: string } | null> {
  const recorded = Bun.file(LAST_INDEX_FILE);
  if (await recorded.exists()) return recorded.json();
  const config = Bun.file(REMOTE_CONFIG_FILE);
  return (await config.exists()) ? { at: new Date(config.lastModified).toISOString(), engine: AUTORAG_REMOTE || "local" } : null;
}

function cameras(all: HomeEvent[]) {
  const byPlace = new Map<string, HomeEvent[]>();
  for (const e of all.filter((x) => x.kind === "scene")) {
    const place = (e.who ?? "").split(" · ")[0].replace(/ CCTV$/, "").trim();
    byPlace.set(place, [...(byPlace.get(place) ?? []), e]);
  }
  return Promise.all([...byPlace].map(async ([place, scenes]) => {
    const stillId = STILL_ID.exec(scenes.at(-1)!.who ?? "")?.[1] ?? null;
    return { place, scenes: scenes.length, lastAt: scenes.at(-1)!.at, stillId, still: stillId ? await stillPath(stillId) : null };
  }));
}

const KAKAO_MESSAGE_LINE = /^\[[^\]]+\] \[(오전|오후)/;
async function kakaoMessageLines(): Promise<number> {
  let count = 0;
  for (const file of new Bun.Glob("*.txt").scanSync("corpus/kakao")) {
    count += (await Bun.file(`corpus/kakao/${file}`).text()).split("\n").filter((l) => KAKAO_MESSAGE_LINE.test(l)).length;
  }
  return count;
}

async function overview() {
  const all = await events();
  const signals = detectSignals(all);
  const today = all.filter((e) => e.day === timeline.today);
  const scenes = all.filter((e) => e.kind === "scene");
  const lastScene = scenes.at(-1);
  const lastCall = all.filter((e) => e.kind === "call").at(-1);
  const docFiles = [...new Bun.Glob("*.md").scanSync("corpus/docs")];
  return {
    today: timeline.today,
    week: { from: timeline.weekFrom, to: timeline.today, days: timeline.days },
    cameras: await cameras(all),
    index: await lastIndexedAt(),
    sourcesLast: Object.fromEntries(["kakao", "call", "doc", "scene", "visit"].map((kind) => [kind, all.filter((e) => e.kind === kind).at(-1)?.at ?? null])),
    sources: {
      kakaoLines: await kakaoMessageLines(),
      calls: all.filter((e) => e.kind === "call").length,
      docs: docFiles.length,
      scenes: scenes.length,
      videoFrames: all.filter((e) => e.kind === "video").length,
    },
    signals: { total: signals.length, red: signals.filter((s) => s.severity === "red").length, titles: signals.map((s) => ({ title: s.title, severity: s.severity })) },
    meds: todayMeds(today.filter((e) => e.kind === "kakao")),
    lastScene: lastScene ? { ...lastScene, stillId: STILL_ID.exec(lastScene.who ?? "")?.[1] ?? STILL_ID.exec(lastScene.text)?.[1], media: await mediaFor(lastScene) } : null,
    lastCall: lastCall ? { ...lastCall, audio: lastCall.ref.replace(/^corpus\/calls\/(.+)\.md:\d+$/, "/calls/$1.m4a") } : null,
  };
}

const summaryCache = new Map<string, string>();
async function summarize(range: string): Promise<string> {
  const cached = summaryCache.get(range);
  if (cached) return cached;
  const all = await events();
  const picked = range === "week" ? all.filter((e) => e.day >= timeline.weekFrom && e.day <= timeline.today) : all.filter((e) => e.day === range);
  const lines = picked.map((e) => `${e.at.replace("T", " ")} [${e.kind}${e.who ? `·${e.who}` : ""}] ${e.text} (${e.ref})`);
  const summary = await chat(MODELS.text, [
    {
      role: "system",
      content: "너는 혼자 사시는 어머니를 돌보는 가족을 돕는다. 주어진 기록(카톡·통화·CCTV 장면·요양보호사 일지·진료 문서)만 근거로, 평소와 다른 점 위주로 3~5줄 한국어 요약을 쓴다. 각 줄 끝에 근거 파일:줄을 괄호로 붙인다. 없는 사실은 쓰지 않는다.",
    },
    { role: "user", content: `${range === "week" ? `한 주(${timeline.weekFrom.slice(5)}~${timeline.today.slice(5)})` : range} 기록:\n${lines.join("\n")}` },
  ]);
  summaryCache.set(range, summary);
  return summary;
}

Bun.serve({
  port: PORT,
  ...(process.env.HOST ? { hostname: process.env.HOST } : {}),
  idleTimeout: 255,
  async fetch(request) {
    const url = new URL(request.url);
    if (url.pathname === "/") {
      if (!url.searchParams.has("feedback")) return new Response(Bun.file("public/index.html"));
      const page = (await Bun.file("public/index.html").text()).replace("</body>", `${FEEDBACK_LOADER}</body>`);
      return new Response(page, { headers: { "Content-Type": "text/html; charset=utf-8" } });
    }
    if (url.pathname === "/feedback.js") return new Response(Bun.file("public/feedback.js"), { headers: { "Content-Type": "text/javascript; charset=utf-8" } });
    if (url.pathname === "/api/feedback-config") {
      return Response.json({ endpoint: process.env.DP_FEEDBACK_URL ?? "", token: process.env.DP_FEEDBACK_KEY ?? "" });
    }
    const stylesheet = /^\/(tokens|components|home|app)\.css$/.exec(url.pathname);
    if (stylesheet) return new Response(Bun.file(`public/${stylesheet[1]}.css`), { headers: { "Content-Type": "text/css; charset=utf-8" } });
    if (url.pathname === "/app.js") return new Response(Bun.file("public/app.js"), { headers: { "Content-Type": "text/javascript; charset=utf-8" } });
    if (url.pathname === "/icons.svg") return new Response(Bun.file("public/icons.svg"), { headers: { "Content-Type": "image/svg+xml" } });
    const logo = /^\/assets\/logos\/([a-z0-9-]+\.svg)$/.exec(url.pathname);
    if (logo) {
      const file = Bun.file(`public/assets/logos/${logo[1]}`);
      return (await file.exists()) ? new Response(file, { headers: { "Content-Type": "image/svg+xml" } }) : new Response("not found", { status: 404 });
    }
    if (url.pathname === "/api/visual-search") {
      if (!VISUAL_SEARCH_ENABLED) return Response.json({ error: "영상 직접 검색은 이 서버에서 꺼져 있습니다 (VISUAL_SEARCH=1 로 켬)" }, { status: 403 });
      const query = (url.searchParams.get("q") ?? "").trim();
      if (!query) return Response.json({ error: "q 가 필요합니다" }, { status: 400 });
      return visualSearch(query).then((r) => Response.json(r), (e) => Response.json({ error: redact(String(e)) }, { status: 502 }));
    }
    if (url.pathname === "/api/ingest" && request.method === "POST") return ingestRequest(request);
    if (url.pathname === "/api/ingest") return Response.json(listJobs());
    const ingestJob = /^\/api\/ingest\/([a-f0-9-]+)$/.exec(url.pathname);
    if (ingestJob) {
      const job = getJob(ingestJob[1]);
      return job ? Response.json(job) : new Response("no such job", { status: 404 });
    }
    const capybara = /^\/assets\/capybara\/([a-z0-9-]+\.png)$/.exec(url.pathname);
    if (capybara) {
      const file = Bun.file(`public/assets/capybara/${capybara[1]}`);
      return (await file.exists()) ? new Response(file) : new Response("not found", { status: 404 });
    }
    if (url.pathname === "/api/events") return Response.json(await Promise.all((await events()).map(async (e) => (e.kind === "scene" || e.kind === "video" ? { ...e, media: await mediaFor(e) } : e))));
    if (url.pathname === "/api/overview") return Response.json(await overview());
    const callAudio = /^\/calls\/(call-\d{8}-\d{4}\.m4a)$/.exec(url.pathname);
    if (callAudio) {
      const file = Bun.file(`data/calls/${callAudio[1]}`);
      return (await file.exists()) ? new Response(file, { headers: { "Content-Type": "audio/mp4" } }) : new Response("not found", { status: 404 });
    }
    if (url.pathname === "/api/replays") return Response.json(await replays());
    if (url.pathname === "/api/signals") return Response.json(await signalsWithMedia());
    const problem = /^\/api\/signals\/([a-z0-9-]+)\/problem$/.exec(url.pathname);
    if (problem) {
      const found = await problemFor(problem[1]);
      return found ? Response.json(found) : new Response("no such signal", { status: 404 });
    }
    if (url.pathname === "/api/ask") {
      const question = url.searchParams.get("q")?.trim();
      if (!question) return new Response("q is required", { status: 400 });
      const mode = (url.searchParams.get("mode") ?? "live") as AskMode;
      if (mode === "replay") {
        const recording = Bun.file(cacheFile(question));
        if (!(await recording.exists())) return new Response("no recording for this question", { status: 404 });
        return playbackStream(await recording.json() as Recording);
      }
      return askStream(question, request, mode === "cache");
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
    const multimodalImage = /^\/mm\/(bathroom-ir|kitchen-day)\.jpg$/.exec(url.pathname);
    if (multimodalImage) return new Response(Bun.file(`data/multimodal-test/${multimodalImage[1]}.jpg`));
    const still = /^\/stills\/(C\d+\.(?:png|jpg))$/.exec(url.pathname);
    if (still) {
      const file = Bun.file(`data/stills/${still[1]}`);
      return (await file.exists()) ? new Response(file) : new Response("not found", { status: 404 });
    }
    const frame = /^\/frames\/([A-Za-z0-9-]+)\/(\d{4})\.jpg$/.exec(url.pathname);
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
