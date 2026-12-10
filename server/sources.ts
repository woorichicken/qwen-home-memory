import { readdir } from "node:fs/promises";

export type SourceKind = "kakao" | "call" | "scene" | "visit" | "doc" | "video";

export type HomeEvent = {
  at: string;
  day: string;
  kind: SourceKind;
  who?: string;
  text: string;
  ref: string;
  label?: string;
  party?: string;
};

const CORPUS = "corpus";
const STORY_YEAR = 2026;
const NOON_HOUR = 12;

const KAKAO_DATE = /^-+ (\d{4})년 (\d{1,2})월 (\d{1,2})일/;
const KAKAO_LINE = /^\[([^\]]+)\] \[(오전|오후) (\d{1,2}):(\d{2})\] (.+)$/;

const CALL_HEADER = /^# 가족 통화 받아쓰기 — (\d{4}-\d{2}-\d{2}) (\d{2}:\d{2})/;
const CALL_NOTICE = /^가상 데모 자료입니다\.[^.]*\.\s*/;
const CALL_PARTY_LINE = /^- 통화: (.+)$/;
const STORY_FILE = "data/story.md";
const STORY_CALL_ROW = /\| ([^|]+?) 통화: [^|]*\| `calls\/(call-\d{8}-\d{4})`/;

async function storyCallParties(): Promise<Map<string, string>> {
  const parties = new Map<string, string>();
  const story = Bun.file(STORY_FILE);
  if (!(await story.exists())) return parties;
  for (const line of (await story.text()).split("\n")) {
    const row = STORY_CALL_ROW.exec(line);
    if (row) parties.set(row[2], row[1].trim().replace(/\s*↔\s*/, " ↔ "));
  }
  return parties;
}

const SCENE_LINE = /^- (\d{4}-\d{2}-\d{2})\(.\) (\d{2}:\d{2}) · ([^·]+) · 장면 (C\d+) — (.+)$/;

const VISIT_FILE = `${CORPUS}/docs/요양보호사-방문일지-1201-1207.md`;
const VISIT_ROW = /^\| (\d{2})-(\d{2})\(.\) \| (\d{2}:\d{2})~[^|]* \| ([^|]*) \| ([^|]*) \| ([^|]*) \| ([^|]*) \|$/;

const VIDEO_SCENE_FILE = `${CORPUS}/scenes/aihub167-fall.md`;
const VIDEO_SCENE_LINE = /^- \[(\d{2}):(\d{2})\] (.+)$/;
const VIDEO_RECORDED_DAY = "2020-10-16";

const DOC_DATE_IN_NAME = /(\d{4})(\d{2})(\d{2})\.md$/;
const DOC_DEFAULT_TIME = "09:30";

const pad = (n: number | string) => String(n).padStart(2, "0");
const stripMarkdown = (text: string) => text.replace(/\*\*/g, "").trim();

async function readLines(path: string): Promise<string[]> {
  return (await Bun.file(path).text()).split("\n");
}

async function kakaoEvents(): Promise<HomeEvent[]> {
  const files = [...new Bun.Glob("*.txt").scanSync(`${CORPUS}/kakao`)].sort().map((f) => `${CORPUS}/kakao/${f}`);
  return (await Promise.all(files.map(kakaoFileEvents))).flat();
}

async function kakaoFileEvents(file: string): Promise<HomeEvent[]> {
  const events: HomeEvent[] = [];
  let day = "";
  (await readLines(file)).forEach((line, index) => {
    const date = KAKAO_DATE.exec(line);
    if (date) {
      day = `${date[1]}-${pad(date[2])}-${pad(date[3])}`;
      return;
    }
    const message = KAKAO_LINE.exec(line);
    if (!message || !day) return;
    const [, who, meridiem, hourText, minute, text] = message;
    const hour12 = Number(hourText) % NOON_HOUR;
    const hour = meridiem === "오후" ? hour12 + NOON_HOUR : hour12;
    events.push({ at: `${day}T${pad(hour)}:${minute}`, day, kind: "kakao", who, text, ref: `${file}:${index + 1}` });
  });
  return events;
}

async function callEvents(): Promise<HomeEvent[]> {
  const dir = `${CORPUS}/calls`;
  const events: HomeEvent[] = [];
  const storyParties = await storyCallParties();
  for (const file of (await readdir(dir)).filter((f) => f.endsWith(".md")).sort()) {
    const lines = await readLines(`${dir}/${file}`);
    const header = lines.map((l) => CALL_HEADER.exec(l)).find(Boolean);
    if (!header) continue;
    const party = lines.map((l) => CALL_PARTY_LINE.exec(l)?.[1]).find(Boolean) ?? storyParties.get(file.replace(/\.md$/, ""));
    const transcript = lines.filter((l) => l && !l.startsWith(">") && !l.startsWith("#") && !l.startsWith("- ")).join(" ");
    const lastLine = lines.findLastIndex((l) => l.trim().length > 0);
    events.push({
      at: `${header[1]}T${header[2]}`,
      day: header[1],
      kind: "call",
      who: "통화(Qwen 받아쓰기)",
      text: transcript.replace(CALL_NOTICE, ""),
      ref: `${dir}/${file}:${lastLine + 1}`,
      ...(party ? { party } : {}),
    });
  }
  return events;
}

const SCENE_FILES = [
  { file: `${CORPUS}/scenes/home-cctv.md`, origin: "Qwen VL · AI 연출 그림" },
  { file: `${CORPUS}/scenes/home-cctv-staged.md`, origin: "연출 글 · 영상 대기" },
];

async function sceneEvents(): Promise<HomeEvent[]> {
  const events: HomeEvent[] = [];
  for (const { file, origin } of SCENE_FILES) {
    if (!(await Bun.file(file).exists())) continue;
    (await readLines(file)).forEach((line, index) => {
      const scene = SCENE_LINE.exec(line);
      if (!scene) return;
      const [, day, time, place, id, text] = scene;
      events.push({ at: `${day}T${time}`, day, kind: "scene", who: `${place.trim()} · ${id} (${origin})`, text, ref: `${file}:${index + 1}` });
    });
  }
  return events;
}

async function visitEvents(): Promise<HomeEvent[]> {
  const events: HomeEvent[] = [];
  (await readLines(VISIT_FILE)).forEach((line, index) => {
    const row = VISIT_ROW.exec(line);
    if (!row) return;
    const [, month, date, time, bloodPressure, meal, outing, note] = row;
    const day = `${STORY_YEAR}-${month}-${date}`;
    const text = `혈압 ${stripMarkdown(bloodPressure)} · ${stripMarkdown(meal)} · 외출: ${stripMarkdown(outing)} · ${stripMarkdown(note)}`;
    events.push({ at: `${day}T${time}`, day, kind: "visit", who: "요양보호사 일지", text, ref: `${VISIT_FILE}:${index + 1}` });
  });
  return events;
}

async function docEvents(): Promise<HomeEvent[]> {
  const dir = `${CORPUS}/docs`;
  const events: HomeEvent[] = [];
  for (const file of (await readdir(dir)).sort()) {
    const date = DOC_DATE_IN_NAME.exec(file);
    if (!date) continue;
    const lines = await readLines(`${dir}/${file}`);
    const titleIndex = lines.findIndex((l) => l.startsWith("# "));
    const day = `${date[1]}-${date[2]}-${date[3]}`;
    events.push({
      at: `${day}T${DOC_DEFAULT_TIME}`,
      day,
      kind: "doc",
      who: "진료·약 문서",
      text: lines[titleIndex]?.replace(/^# /, "") ?? file,
      ref: `${dir}/${file}:${titleIndex + 1}`,
    });
  }
  return events;
}

async function videoSceneEvents(): Promise<HomeEvent[]> {
  const events: HomeEvent[] = [];
  (await readLines(VIDEO_SCENE_FILE)).forEach((line, index) => {
    const scene = VIDEO_SCENE_LINE.exec(line);
    if (!scene) return;
    const [, minutes, seconds, text] = scene;
    events.push({
      at: `${VIDEO_RECORDED_DAY}T00:${minutes}:${seconds}`,
      day: VIDEO_RECORDED_DAY,
      kind: "video",
      who: "시험 영상(AI Hub 167) · Qwen VL",
      text,
      ref: `${VIDEO_SCENE_FILE}:${index + 1}`,
      label: `시험 영상 ${minutes}:${seconds}`,
    });
  });
  return events;
}

const HOME_CLIP_FILE = `${CORPUS}/scenes/home-cctv-video.md`;
const HOME_CLIP_LINE = /^- (\d{4}-\d{2}-\d{2})\(.\) (\d{2}):(\d{2}) · (.+?) CCTV 영상 (C\d+) \[\+(\d+)초\] (.+)$/;

async function homeClipEvents(): Promise<HomeEvent[]> {
  if (!(await Bun.file(HOME_CLIP_FILE).exists())) return [];
  const events: HomeEvent[] = [];
  (await readLines(HOME_CLIP_FILE)).forEach((line, index) => {
    const clip = HOME_CLIP_LINE.exec(line);
    if (!clip) return;
    const [, day, hour, minute, place, id, offset, text] = clip;
    events.push({
      at: `${day}T${hour}:${minute}:${offset.padStart(2, "0")}`,
      day,
      kind: "video",
      who: `${place} · 집 CCTV 영상 ${id} · Qwen VL`,
      text,
      ref: `${HOME_CLIP_FILE}:${index + 1}`,
      label: `${id} 영상 +${offset}초`,
    });
  });
  return events;
}

export async function loadEvents(): Promise<HomeEvent[]> {
  const groups = await Promise.all([kakaoEvents(), callEvents(), sceneEvents(), visitEvents(), docEvents(), videoSceneEvents(), homeClipEvents()]);
  return groups.flat().sort((a, b) => a.at.localeCompare(b.at));
}
