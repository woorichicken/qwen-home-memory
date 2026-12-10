import { readdir, rm } from "node:fs/promises";
import { MODELS, chat, chatStream, toDataUrl } from "../scripts/qwen";

export type IngestKind = "kakao" | "call" | "doc" | "frame";
type StepState = "wait" | "run" | "done" | "fail";
type Step = { key: string; label: string; state: StepState; detail: string; ms: number };
export type IngestJob = {
  id: string;
  kind: IngestKind;
  state: "queued" | "running" | "done" | "failed";
  createdAt: string;
  steps: Step[];
  output: { file: string; newEvents: number; indexSeconds?: number; foundInIndex?: boolean } | null;
  error: string | null;
};

type IngestDeps = {
  countEvents: (kind: string) => Promise<number>;
  invalidate: () => void;
  remote: string;
  remoteRoot: string;
  remoteReachable: () => Promise<boolean>;
  autoragBin: string;
  autoragConfig: string;
};

const KIND_EVENT: Record<IngestKind, string> = { kakao: "kakao", call: "call", doc: "doc", frame: "scene" };
const KAKAO_DATE = /^-+ \d{4}년 \d{1,2}월 \d{1,2}일/m;
const KAKAO_LINE = /^\[[^\]]+\] \[(오전|오후) \d{1,2}:\d{2}\] .+$/m;
const AT_FIELD = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/;
const DAY_FIELD = /^(\d{4})-(\d{2})-(\d{2})/;
const PLACE_FIELD = /^[가-힣A-Za-z0-9 ]{1,12}$/;
const STILL_ID = /^C(\d+)\.(png|jpg)$/;
const WEEKDAY = ["일", "월", "화", "수", "목", "금", "토"];
const MIN_PDF_TEXT_CHARS = 40;
const PDF_RENDER_DPI = "150";
const PDF_MAX_PAGES = "2";
const SEARCH_BUSY_POLL_MS = 5_000;
const SEARCH_BUSY_MAX_WAIT_MS = 300_000;
const SCENES_FILE = "corpus/scenes/home-cctv.md";
const LAST_INDEX_FILE = ".autorag/last-index.json";

const TRANSCRIBE_PROMPT = "이 통화 음성을 한국어로 들리는 그대로 받아써 줘. 설명 없이 받아쓴 글만.";
const DOC_PROMPT = "이 문서 사진(처방전·복약 안내·진료 소견·방문 일지 등)의 내용을 한국어 마크다운으로 빠짐없이 옮겨 적어. 첫 줄은 「# 문서 제목」. 표는 마크다운 표로. 보이지 않는 내용은 지어내지 않는다.";
const SCENE_PROMPT = [
  "너는 혼자 사시는 어르신 집의 CCTV 기록원이다. 이 정지 화면에 보이는 사실만 한국어 한두 문장으로 쓴다.",
  "어르신의 자세(서 있음·걷는 중·앉음·주저앉음·쓰러짐·일어나는 중)와 손이 무엇을 짚는지, 조명(어두움·불 켜짐)을 꼭 적는다.",
  "비틀거리거나 벽을 짚고 있으면 「휘청」, 바닥에 주저앉거나 넘어졌으면 「주저앉음」이라는 낱말을 쓰고 문장 앞에 「⚠」를 붙인다.",
  "약통·약·현관·신발처럼 돌봄에 중요한 물건이 보이면 적는다. 화면의 날짜·시각 글자와 「AI 생성」 표시는 적지 않는다. 추측은 「~로 보임」.",
].join("\n");

const jobs = new Map<string, IngestJob>();
let queue: Promise<void> = Promise.resolve();

export function listJobs(): IngestJob[] {
  return [...jobs.values()].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

export function getJob(id: string): IngestJob | undefined {
  return jobs.get(id);
}

const STEP_LABELS: Record<IngestKind, string> = {
  kakao: "카톡 줄 나누기",
  call: `Qwen ${MODELS.asr} 받아쓰기`,
  doc: `글 뽑기 (PDF 글자 · 사진은 Qwen ${MODELS.vision})`,
  frame: `Qwen ${MODELS.vision} — 장면을 글로`,
};

function newJob(kind: IngestKind): IngestJob {
  const job: IngestJob = {
    id: crypto.randomUUID().slice(0, 8),
    kind,
    state: "queued",
    createdAt: new Date().toISOString(),
    steps: [
      { key: "save", label: "받은 파일 확인", state: "wait", detail: "", ms: 0 },
      { key: "process", label: STEP_LABELS[kind], state: "wait", detail: "", ms: 0 },
      { key: "corpus", label: "corpus 에 쓰기 · 새 기록 세기", state: "wait", detail: "", ms: 0 },
      { key: "index", label: "AutoRAG 색인(lite refresh)", state: "wait", detail: "", ms: 0 },
      { key: "verify", label: "색인에서 찾아보기(lite retrieve)", state: "wait", detail: "", ms: 0 },
    ],
    output: null,
    error: null,
  };
  jobs.set(job.id, job);
  return job;
}

async function step<T>(job: IngestJob, key: string, run: (setDetail: (d: string) => void) => Promise<T>): Promise<T> {
  const current = job.steps.find((s) => s.key === key)!;
  const startedAt = performance.now();
  current.state = "run";
  try {
    const result = await run((d) => { current.detail = d; });
    current.state = "done";
    return result;
  } catch (error) {
    current.state = "fail";
    current.detail = error instanceof Error ? error.message : String(error);
    throw error;
  } finally {
    current.ms = Math.round(performance.now() - startedAt);
  }
}

const pad = (n: number | string) => String(n).padStart(2, "0");
const weekdayOf = (day: string) => WEEKDAY[new Date(`${day}T12:00:00`).getDay()];
const compactStamp = () => new Date().toISOString().replace(/\D/g, "").slice(0, 14);

async function run(cmd: string[], input?: Uint8Array): Promise<{ code: number; stdout: string; stderr: string }> {
  const child = Bun.spawn(cmd, { stdin: input ?? "ignore", stdout: "pipe", stderr: "pipe" });
  const [stdout, stderr, code] = await Promise.all([new Response(child.stdout).text(), new Response(child.stderr).text(), child.exited]);
  return { code, stdout, stderr };
}

async function processKakao(bytes: Uint8Array): Promise<{ file: string; snippet: string }> {
  const text = new TextDecoder().decode(bytes);
  if (!KAKAO_DATE.test(text) || !KAKAO_LINE.test(text)) throw new Error("카카오톡 「대화 내보내기(텍스트)」 형식이 아닙니다 — 날짜 줄과 [이름] [오전 9:00] 줄이 필요");
  const file = `corpus/kakao/kakao-${compactStamp()}.txt`;
  await Bun.write(file, text);
  const messages = text.split("\n").filter((l) => KAKAO_LINE.test(l)).map((l) => l.replace(/^\[[^\]]+\] \[[^\]]+\] /, ""));
  const longest = messages.reduce((a, b) => (b.length > a.length ? b : a), "");
  return { file, snippet: longest };
}

async function processCall(bytes: Uint8Array, at: string, party: string): Promise<{ file: string; snippet: string; marker: string }> {
  const when = AT_FIELD.exec(at);
  if (!when) throw new Error("통화 시각(at)이 필요합니다 — 예: 2026-12-08T19:30");
  const [, y, m, d, hh, mm] = when;
  const name = `call-${y}${m}${d}-${hh}${mm}`;
  const audioFile = `data/calls/${name}.m4a`;
  const transcriptFile = `corpus/calls/${name}.md`;
  if (await Bun.file(transcriptFile).exists()) throw new Error(`같은 시각의 통화가 이미 있습니다: ${name}`);
  const uploadFile = `${audioFile}.upload`;
  await Bun.write(uploadFile, bytes);
  const toM4a = await run(["ffmpeg", "-v", "error", "-y", "-i", uploadFile, "-c:a", "aac", "-b:a", "64k", audioFile]);
  await rm(uploadFile, { force: true });
  if (toM4a.code !== 0) throw new Error(`음성 변환 실패: ${toM4a.stderr.slice(0, 200)}`);
  const transcript = await transcribe(audioFile).catch(async (error) => {
    await rm(audioFile, { force: true });
    throw error;
  });
  if (!transcript.trim()) {
    await rm(audioFile, { force: true });
    throw new Error("받아쓰기 결과가 비었습니다");
  }
  await Bun.write(transcriptFile, [
    "> 올린 통화 녹음을 받아쓴 글",
    "",
    `# 가족 통화 받아쓰기 — ${y}-${m}-${d} ${hh}:${mm}`,
    "",
    `- 원본 음성: \`${audioFile}\``,
    `- 받아쓰기: Qwen \`${MODELS.asr}\` (화자 구분 없음)`,
    ...(party.trim() ? [`- 통화: ${party.trim().replace(/\s+/g, " ")}`] : []),
    "",
    transcript.trim(),
    "",
  ].join("\n"));
  return { file: transcriptFile, snippet: transcript.trim().slice(0, 40), marker: `${y}-${m}-${d} ${hh}:${mm}` };
}

async function transcribe(audioFile: string): Promise<string> {
  const child = Bun.spawn(["ffmpeg", "-v", "error", "-i", audioFile, "-ar", "16000", "-ac", "1", "-f", "mp3", "pipe:1"], { stdout: "pipe" });
  const mp3 = new Uint8Array(await new Response(child.stdout).arrayBuffer());
  if ((await child.exited) !== 0) throw new Error("mp3 변환 실패");
  return chatStream(MODELS.asr, [
    { role: "user", content: [{ type: "input_audio", input_audio: { data: toDataUrl(mp3, "audio/mpeg"), format: "mp3" } }, { type: "text", text: TRANSCRIBE_PROMPT }] },
  ], { modalities: ["text"] });
}

async function imagesFromPdf(pdfFile: string, workDir: string): Promise<string[]> {
  const rendered = await run(["pdftoppm", "-png", "-r", PDF_RENDER_DPI, "-f", "1", "-l", PDF_MAX_PAGES, pdfFile, `${workDir}/page`]);
  if (rendered.code !== 0) throw new Error(`PDF 그림 변환 실패: ${rendered.stderr.slice(0, 200)}`);
  return (await readdir(workDir)).filter((f) => f.startsWith("page") && f.endsWith(".png")).sort().map((f) => `${workDir}/${f}`);
}

async function readDocument(bytes: Uint8Array, mime: string, setDetail: (d: string) => void): Promise<string> {
  const workDir = `/tmp/qhm-ingest-${crypto.randomUUID().slice(0, 8)}`;
  await Bun.write(`${workDir}/.keep`, "");
  let images: { bytes: Uint8Array; mime: string }[] = [];
  if (mime === "application/pdf") {
    const pdfFile = `${workDir}/upload.pdf`;
    await Bun.write(pdfFile, bytes);
    const text = await run(["pdftotext", "-layout", pdfFile, "-"]);
    if (text.code === 0 && text.stdout.replace(/\s/g, "").length >= MIN_PDF_TEXT_CHARS) {
      setDetail("PDF 글자 그대로 뽑음");
      return text.stdout.trim();
    }
    setDetail(`글자 없는 PDF — 앞 ${PDF_MAX_PAGES}쪽을 그림으로 Qwen VL`);
    images = await Promise.all((await imagesFromPdf(pdfFile, workDir)).map(async (f) => ({ bytes: new Uint8Array(await Bun.file(f).arrayBuffer()), mime: "image/png" })));
  } else {
    images = [{ bytes, mime }];
  }
  const pages: string[] = [];
  for (const image of images) {
    pages.push(await chat(MODELS.vision, [
      { role: "system", content: DOC_PROMPT },
      { role: "user", content: [{ type: "image_url", image_url: { url: toDataUrl(image.bytes, image.mime) } }] },
    ]));
  }
  return pages.join("\n\n").trim();
}

async function processDoc(bytes: Uint8Array, mime: string, at: string, title: string, setDetail: (d: string) => void): Promise<{ file: string; snippet: string }> {
  const day = DAY_FIELD.exec(at);
  if (!day) throw new Error("문서 날짜(at)가 필요합니다 — 예: 2026-12-08");
  if (!["application/pdf", "image/png", "image/jpeg"].includes(mime)) throw new Error(`PDF·PNG·JPG 만 받습니다 (받은 형식: ${mime})`);
  const body = await readDocument(bytes, mime, setDetail);
  if (!body) throw new Error("문서에서 글을 읽지 못했습니다");
  const hasTitle = body.startsWith("# ");
  const heading = title.trim() ? `# ${title.trim()}` : hasTitle ? "" : "# 올린 문서";
  const file = `corpus/docs/upload-${compactStamp().slice(8)}-${day[1]}${day[2]}${day[3]}.md`;
  await Bun.write(file, ["> 올린 문서를 옮겨 적은 글", "", heading, "", body, ""].filter((l, i) => !(i === 2 && !l)).join("\n"));
  return { file, snippet: body.replace(/^#.*\n/, "").replace(/[|#*\-\s]+/g, " ").trim().slice(0, 40) };
}

async function nextStillId(): Promise<string> {
  const used = (await readdir("data/stills")).map((f) => STILL_ID.exec(f)?.[1]).filter(Boolean).map(Number);
  const inText = [...(await Bun.file(SCENES_FILE).text()).matchAll(/장면 C(\d+)/g)].map((m) => Number(m[1]));
  return `C${Math.max(0, ...used, ...inText) + 1}`;
}

async function processFrame(bytes: Uint8Array, mime: string, at: string, place: string): Promise<{ file: string; snippet: string; marker: string }> {
  const when = AT_FIELD.exec(at);
  if (!when) throw new Error("장면 시각(at)이 필요합니다 — 예: 2026-12-08T02:15");
  if (!PLACE_FIELD.test(place)) throw new Error("카메라 자리(place)가 필요합니다 — 예: 욕실 앞");
  if (!["image/png", "image/jpeg"].includes(mime)) throw new Error(`PNG·JPG 만 받습니다 (받은 형식: ${mime})`);
  const id = await nextStillId();
  const description = (await chat(MODELS.vision, [
    { role: "system", content: SCENE_PROMPT },
    { role: "user", content: [{ type: "image_url", image_url: { url: toDataUrl(bytes, mime) } }] },
  ])).replace(/\s+/g, " ").trim();
  if (!description) throw new Error("장면 글이 비었습니다");
  await Bun.write(`data/stills/${id}.${mime === "image/png" ? "png" : "jpg"}`, bytes);
  const [, y, m, d, hh, mm] = when;
  const day = `${y}-${m}-${d}`;
  const line = `- ${day}(${weekdayOf(day)}) ${hh}:${mm} · ${place.trim()} CCTV · 장면 ${id} — ${description}`;
  const current = (await Bun.file(SCENES_FILE).text()).trimEnd();
  await Bun.write(SCENES_FILE, `${current}\n${line}\n`);
  return { file: SCENES_FILE, snippet: description.slice(0, 40), marker: `장면 ${id}` };
}

async function waitForIdleSearch(setDetail: (d: string) => void) {
  const startedAt = Date.now();
  while (Date.now() - startedAt < SEARCH_BUSY_MAX_WAIT_MS) {
    const busy = await run(["pgrep", "-f", "ar\\.sh$|autorag --config .* search"]);
    if (busy.code !== 0) return;
    setDetail("질문 답을 만드는 중 — 끝나면 색인");
    await Bun.sleep(SEARCH_BUSY_POLL_MS);
  }
}

async function refreshIndex(deps: IngestDeps, setDetail: (d: string) => void): Promise<{ engine: string; seconds: number }> {
  await waitForIdleSearch(setDetail);
  const useRemote = deps.remote !== "" && (await deps.remoteReachable());
  const startedAt = performance.now();
  setDetail(useRemote ? `${deps.remote} 로 corpus 보내고 refresh` : "맥북 로컬 색인 refresh");
  const result = useRemote
    ? await run(["bash", "scripts/sync-spark.sh"])
    : await run([deps.autoragBin, "--config", deps.autoragConfig, "lite", "refresh", "--full"]);
  if (result.code !== 0) throw new Error(`색인 실패(exit ${result.code}): ${result.stderr.slice(-200)}`);
  const seconds = Math.round((performance.now() - startedAt) / 1000);
  const engine = useRemote ? deps.remote : "local";
  await Bun.write(LAST_INDEX_FILE, JSON.stringify({ at: new Date().toISOString(), engine }));
  setDetail(`${engine} · ${seconds}초`);
  return { engine, seconds };
}

type RetrieveResult = { source: string; content?: string };

const VERIFY_TOP_K = 5;
const VERIFY_TOP_K_MARKED = 10;

async function findInIndex(deps: IngestDeps, file: string, snippet: string, engine: string, marker?: string): Promise<boolean> {
  const args = ["lite", "retrieve", marker ? `${marker} ${snippet}` : snippet, "--top-k", String(marker ? VERIFY_TOP_K_MARKED : VERIFY_TOP_K), "--json"];
  const result = engine === "local"
    ? await run([deps.autoragBin, "--config", deps.autoragConfig, ...args])
    : await run(["ssh", "-o", "BatchMode=yes", deps.remote, `${deps.remoteRoot}/ar.sh`], new TextEncoder().encode(args.map((a) => `${a}\0`).join("")));
  const path = file.replace(/^corpus\//, "/corpus/");
  const results = (JSON.parse(result.stdout || "{}").results ?? []) as RetrieveResult[];
  return results.some((r) => r.source.includes(path) && (!marker || (r.content ?? "").includes(marker)));
}

export function startIngest(kind: IngestKind, file: File, fields: { at: string; place: string; title: string; party: string }, deps: IngestDeps): IngestJob {
  const job = newJob(kind);
  queue = queue.then(async () => {
    job.state = "running";
    try {
      const bytes = await step(job, "save", async (detail) => {
        const data = new Uint8Array(await file.arrayBuffer());
        if (data.length === 0) throw new Error("빈 파일입니다");
        detail(`${Math.round(data.length / 1024)}KB · ${file.type || "형식 모름"}`);
        return data;
      });
      const before = await deps.countEvents(KIND_EVENT[kind]);
      const produced: { file: string; snippet: string; marker?: string } = await step(job, "process", async (detail) => {
        if (kind === "kakao") return processKakao(bytes);
        if (kind === "call") return processCall(bytes, fields.at, fields.party);
        if (kind === "doc") return processDoc(bytes, file.type, fields.at, fields.title, detail);
        return processFrame(bytes, file.type, fields.at, fields.place);
      });
      const newEvents = await step(job, "corpus", async (detail) => {
        deps.invalidate();
        const added = (await deps.countEvents(KIND_EVENT[kind])) - before;
        detail(`${produced.file} · 새 기록 ${added}건`);
        if (added <= 0) throw new Error("corpus 에 썼지만 화면 기록이 늘지 않았습니다 — 형식 확인 필요");
        return added;
      });
      job.output = { file: produced.file, newEvents };
      const indexed = await step(job, "index", (detail) => refreshIndex(deps, detail));
      job.output.indexSeconds = indexed.seconds;
      job.output.foundInIndex = await step(job, "verify", async (detail) => {
        const found = await findInIndex(deps, produced.file, produced.snippet, indexed.engine, produced.marker);
        detail(found ? `「${produced.snippet.slice(0, 20)}」 → ${produced.file} 찾음` : "색인에서 아직 못 찾음");
        if (!found) throw new Error("색인에서 새 파일을 찾지 못했습니다");
        return found;
      });
      job.state = "done";
    } catch (error) {
      job.state = "failed";
      job.error = error instanceof Error ? error.message : String(error);
    }
  });
  return job;
}
