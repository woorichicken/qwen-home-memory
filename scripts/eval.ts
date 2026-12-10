import { resolve } from "node:path";
import { MODELS, chat } from "./qwen";

const QUESTIONS_FILE = "eval/questions.md";
const RESULTS_JSON = "eval/results.json";
const RESULTS_MD = "eval/results.md";
const AUTORAG_BIN = process.env.AUTORAG_BIN ?? `${process.env.HOME}/.bun/bin/autorag`;
const AUTORAG_CONFIG = resolve(".autorag/config.json");
const AUTORAG_REMOTE = process.env.AUTORAG_REMOTE ?? "";
const AUTORAG_REMOTE_ROOT = process.env.AUTORAG_REMOTE_ROOT ?? "/home/lightsoft/jobs/qwen-home-memory";
const RETRIEVE_TOP_K = 5;
const CONCURRENCY = Number(process.env.EVAL_CONCURRENCY ?? 2);
const STORY_CONTEXT = "(기준: 오늘은 2026-12-08. 가족 기록은 2026-12-01~12-07 한 주이고 「엄마」는 혼자 사시는 어머니. 장면 기록 aihub167-fall 은 엄마 집이 아닌 공용 실내에서 찍은 시험 영상이다.)";
const SCENE_FILES = ["scenes/home-cctv.md", "scenes/home-cctv-staged.md"];

const ROW = /^\| (Q\d+) \| ([^|]+) \| ([^|]+) \| ([^|]+) \| ([^|]+) \|$/;
const FILE_REF = /`([a-z]+\/[^`:]+\.(?:md|txt|m4a))(?::(\d+))?`/g;
const SCENE_ID = /장면 (C\d+)/g;
const LINE_TOLERANCE = 1;

type GoldRef = { file: string; line?: number };
type Chunk = { file: string; lineStart: number; lineEnd: number };
type Question = { id: string; question: string; gold: string; evidence: string; goldFiles: string[]; goldRefs: GoldRef[] };
type Result = Question & { retrievedFiles: string[]; retrievalHit: boolean; lineHit: boolean; answer: string; seconds: number; verdict: string; reason: string };

async function sceneLines(): Promise<Map<string, GoldRef>> {
  const map = new Map<string, GoldRef>();
  for (const file of SCENE_FILES) {
    const source = Bun.file(`corpus/${file}`);
    if (!(await source.exists())) continue;
    (await source.text()).split("\n").forEach((line, index) => {
      const id = /장면 (C\d+) —/.exec(line)?.[1];
      if (id && !map.has(id)) map.set(id, { file, line: index + 1 });
    });
  }
  return map;
}

function parseQuestions(text: string, scenes: Map<string, GoldRef>): Question[] {
  return text.split("\n").map((line) => ROW.exec(line)).filter((m) => m !== null).map(([, id, question, gold, evidence]) => {
    const refs: GoldRef[] = [...evidence.matchAll(FILE_REF)]
      .filter((m) => !m[1].startsWith("story.md"))
      .map((m) => {
        const file = m[1].replace(/\.m4a$/, ".md");
        const isCall = file.startsWith("calls/");
        return { file, line: isCall || !m[2] ? undefined : Number(m[2]) };
      });
    for (const scene of evidence.matchAll(SCENE_ID)) {
      const ref = scenes.get(scene[1]);
      if (ref) refs.push(ref);
    }
    return { id, question: question.trim(), gold: gold.trim(), evidence: evidence.trim(), goldFiles: [...new Set(refs.map((r) => r.file))], goldRefs: refs };
  });
}

function lineHit(refs: GoldRef[], chunks: Chunk[]): boolean {
  return refs.some((ref) => chunks.some((chunk) => chunk.file === ref.file
    && (ref.line === undefined || (ref.line >= chunk.lineStart - LINE_TOLERANCE && ref.line <= chunk.lineEnd + LINE_TOLERANCE))));
}

async function run(args: string[]): Promise<{ stdout: string; seconds: number; exitCode: number }> {
  const startedAt = performance.now();
  const child = AUTORAG_REMOTE
    ? Bun.spawn(["ssh", "-o", "BatchMode=yes", AUTORAG_REMOTE, `${AUTORAG_REMOTE_ROOT}/ar.sh`], {
      stdin: new TextEncoder().encode(args.map((a) => `${a}\0`).join("")),
      stdout: "pipe",
      stderr: "ignore",
    })
    : Bun.spawn([AUTORAG_BIN, "--config", AUTORAG_CONFIG, ...args], { stdout: "pipe", stderr: "ignore", env: process.env });
  const stdout = await new Response(child.stdout).text();
  return { stdout, exitCode: await child.exited, seconds: Math.round((performance.now() - startedAt) / 1000) };
}

const corpusRelative = (path: string) => path.slice(path.indexOf("corpus/") + "corpus/".length);

type RetrievedResult = { source: string; metadata?: { lineNumber?: number; lineEnd?: number } };

async function retrieve(question: string): Promise<Chunk[]> {
  const { stdout } = await run(["lite", "retrieve", question, "--top-k", String(RETRIEVE_TOP_K), "--json"]);
  const parsed = JSON.parse(stdout) as { results?: RetrievedResult[] };
  return (parsed.results ?? []).map((r) => ({
    file: corpusRelative(r.source),
    lineStart: r.metadata?.lineNumber ?? 0,
    lineEnd: r.metadata?.lineEnd ?? r.metadata?.lineNumber ?? 0,
  }));
}

function lastAnswer(stdout: string): string {
  let answer = "";
  let pending = "";
  for (const line of stdout.split("\n")) {
    pending += `${line}\n`;
    try {
      const parsed = JSON.parse(pending);
      pending = "";
      answer = parsed.answer ?? parsed.response?.answer ?? answer;
    } catch {
      continue;
    }
  }
  return answer;
}

async function judge(q: Question, answer: string): Promise<{ verdict: string; reason: string }> {
  if (!answer) return { verdict: "틀림", reason: "답 없음" };
  const reply = await chat(MODELS.text, [
    { role: "system", content: "채점자다. 정답의 핵심 사실(날짜·시각·약 이름·횟수)이 답에 맞게 들어 있으면 「맞음」, 일부만 맞으면 「부분」, 핵심이 틀리거나 없으면 「틀림」. 답이 더 많은 내용을 말해도 핵심이 맞으면 맞음. JSON 한 줄로만: {\"verdict\":\"맞음|부분|틀림\",\"reason\":\"한 문장\"}" },
    { role: "user", content: `질문: ${q.question}\n정답: ${q.gold}\n답: ${answer}` },
  ], { response_format: { type: "json_object" } });
  try {
    return JSON.parse(reply);
  } catch {
    return { verdict: "틀림", reason: `채점 응답 해석 실패: ${reply.slice(0, 80)}` };
  }
}

async function evaluate(q: Question): Promise<Result> {
  const chunks = await retrieve(q.question);
  const retrievedFiles = [...new Set(chunks.map((c) => c.file))];
  const search = await run(["search", `${q.question}\n${STORY_CONTEXT}`, "--json"]);
  const answer = lastAnswer(search.stdout);
  const { verdict, reason } = await judge(q, answer);
  const result = { ...q, retrievedFiles, retrievalHit: q.goldFiles.some((f) => retrievedFiles.includes(f)), lineHit: lineHit(q.goldRefs, chunks), answer, seconds: search.seconds, verdict, reason };
  console.log(`${q.id} file=${result.retrievalHit ? "hit" : "miss"} line=${result.lineHit ? "hit" : "miss"} answer=${verdict} ${search.seconds}s (exit ${search.exitCode})`);
  return result;
}

const only = process.argv.slice(2);
const questions = parseQuestions(await Bun.file(QUESTIONS_FILE).text(), await sceneLines()).filter((q) => only.length === 0 || only.includes(q.id));
const results: Result[] = [];
for (let i = 0; i < questions.length; i += CONCURRENCY) {
  results.push(...(await Promise.all(questions.slice(i, i + CONCURRENCY).map(evaluate))));
  await Bun.write(RESULTS_JSON, JSON.stringify(results, null, 2));
}

const count = (verdict: string) => results.filter((r) => r.verdict === verdict).length;
const hits = results.filter((r) => r.retrievalHit).length;
const lineHits = results.filter((r) => r.lineHit).length;
const medianSeconds = results.map((r) => r.seconds).sort((a, b) => a - b)[Math.floor(results.length / 2)] ?? 0;
const markdown = [
  "> 가상 데모 자료 — 실제 인물·기관과 무관",
  "",
  "# 평가 결과 — `eval/questions.md` 20문항",
  "",
  `- 검색 적중 — 줄 단위(정답 근거 줄이 \`autorag lite retrieve\` 상위 ${RETRIEVE_TOP_K}개 조각의 줄 범위 ±${LINE_TOLERANCE} 안, 통화는 파일 단위): **${lineHits}/${results.length}** · 파일 단위 ${hits}/${results.length}`,
  `- 답 정확도(\`autorag search\` 답을 Qwen \`${MODELS.text}\` 이 정답과 대조): 맞음 **${count("맞음")}** · 부분 ${count("부분")} · 틀림 ${count("틀림")} / ${results.length}`,
  `- 답 시간 중앙값: ${medianSeconds}초`,
  "- 채점은 LLM 판정이라 사람 확인 전 참고값이다.",
  "",
  "| # | 질문 | 줄 적중 | 답 | 시간 | 채점 이유 |",
  "|---|---|---|---|---|---|",
  ...results.map((r) => `| ${r.id} | ${r.question} | ${r.lineHit ? "✔" : "✘"} | ${r.verdict} | ${r.seconds}s | ${r.reason.replace(/\|/g, "/")} |`),
  "",
].join("\n");
await Bun.write(RESULTS_MD, markdown);
console.log(markdown.split("\n").slice(4, 7).join("\n"));
