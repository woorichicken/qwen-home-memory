const SAMPLE_QUESTIONS = [
  "엄마 지난주에 약 제때 드셨어?",
  "엄마 이번 주에 넘어진 적 있어?",
  "엄마 12-04 저녁 약 드셨어?",
  "어지럽다고 한 날 밤 영상에 무슨 일이 있었어?",
  "혈압약이 언제 어떻게 바뀌었어?",
  "왜 엄마는 밤에 깜깜한 복도로 다녀?",
  "어르신이 넘어진 장면 영상 몇 초야?",
];
const MULTIMODAL_TEST = [
  { query: "어르신이 넘어진 장면", hit: "AI Hub 167 낙상 클립 0:50–1:20 (원본 250~280초) · 1위", note: "정답 라벨 260~262초 · 눈으로 본 넘어짐 269~270초 둘 다 구간 안", images: ["/frames/aihub167-fall/0260.jpg", "/frames/aihub167-fall/0270.jpg"], warn: true },
  { query: "화장실 문 앞 주저앉음", hit: "bathroom-ir.jpg · 1위", note: "C7 그림은 이 시험 색인에 없었음", images: ["/mm/bathroom-ir.jpg"], warn: true },
  { query: "부엌에서 낮에 요리", hit: "C1.png · kitchen-day.jpg", note: "그림만 보고 찾음(글 설명 없음)", images: ["/stills/C1.png", "/mm/kitchen-day.jpg"], warn: false },
];
const VISUAL_SEARCH_RECORDED = [{"query": "어르신이 넘어진 장면", "seconds": 8.2, "results": [{"rank": 1, "file": "aihub167-fall-200-300.mp4", "kind": "video", "startSec": 50, "endSec": 80, "range": "0:50–1:20", "score": 1, "preview": "/frames/aihub167-fall/0250.jpg"}, {"rank": 2, "file": "C1.mp4", "kind": "video", "startSec": 0, "endSec": 10, "range": "0:00–0:10", "score": 0.843, "preview": "/frames/home-C1/0000.jpg"}, {"rank": 3, "file": "C2.mp4", "kind": "video", "startSec": 0, "endSec": 10, "range": "0:00–0:10", "score": 0.692, "preview": "/frames/home-C2/0000.jpg"}, {"rank": 4, "file": "C1.png", "kind": "image", "startSec": null, "endSec": null, "range": null, "score": 0.545, "preview": "/stills/C1.png"}, {"rank": 5, "file": "bathroom-ir.jpg", "kind": "image", "startSec": null, "endSec": null, "range": null, "score": 0, "preview": "/mm/bathroom-ir.jpg"}], "at": "2026-12-10T16:07"}, {"query": "화장실 문 앞 주저앉음", "seconds": 6.8, "results": [{"rank": 1, "file": "bathroom-ir.jpg", "kind": "image", "startSec": null, "endSec": null, "range": null, "score": 1, "preview": "/mm/bathroom-ir.jpg"}, {"rank": 2, "file": "aihub167-fall-200-300.mp4", "kind": "video", "startSec": 50, "endSec": 80, "range": "0:50–1:20", "score": 0.843, "preview": "/frames/aihub167-fall/0250.jpg"}, {"rank": 3, "file": "C2.mp4", "kind": "video", "startSec": 0, "endSec": 10, "range": "0:00–0:10", "score": 0.692, "preview": "/frames/home-C2/0000.jpg"}, {"rank": 4, "file": "C4.png", "kind": "image", "startSec": null, "endSec": null, "range": null, "score": 0.402, "preview": "/stills/C4.png"}, {"rank": 5, "file": "C3.png", "kind": "image", "startSec": null, "endSec": null, "range": null, "score": 0, "preview": "/stills/C3.png"}], "at": "2026-12-10T16:07"}, {"query": "부엌에서 낮에 요리", "seconds": 6.4, "results": [{"rank": 1, "file": "C1.png", "kind": "image", "startSec": null, "endSec": null, "range": null, "score": 1, "preview": "/stills/C1.png"}, {"rank": 2, "file": "kitchen-day.jpg", "kind": "image", "startSec": null, "endSec": null, "range": null, "score": 0.843, "preview": "/mm/kitchen-day.jpg"}, {"rank": 3, "file": "aihub167-fall-200-300.mp4", "kind": "video", "startSec": 50, "endSec": 80, "range": "0:50–1:20", "score": 0.692, "preview": "/frames/aihub167-fall/0250.jpg"}, {"rank": 4, "file": "C1.mp4", "kind": "video", "startSec": 0, "endSec": 10, "range": "0:00–0:10", "score": 0.545, "preview": "/frames/home-C1/0000.jpg"}, {"rank": 5, "file": "bathroom-ir.jpg", "kind": "image", "startSec": null, "endSec": null, "range": null, "score": 0, "preview": "/mm/bathroom-ir.jpg"}], "at": "2026-12-10T16:07"}];
const WEEKDAY = ["일", "월", "화", "수", "목", "금", "토"];
const SHOWN_CLIPS = ["C3", "C7"];
const EXPECT_SECONDS = 60;
const SLOW_AFTER_SECONDS = 70;
const TICK_MS = 200;
const MAX_THUMBS = 4;
const CALL_PREVIEW_CHARS = 120;
const DAY_LINE_CHARS = 60;
const TODAY_KAKAO_ROWS = 8;
const SERVICE_NAME = "엄마, 아빠 괜찮아?";
const VIEW_NAMES = { 1: "오늘 한눈에", 2: "평소와 다른 신호", 3: "질문", 4: "질문 › 근거 열기", 5: "한 주 타임라인", 6: "장면 기록", 8: "기록 연결", s1: "시작", s2: "시작", s3: "시작", c1: "카메라 추가", c2: "카메라 추가", c3: "카메라 추가", c4: "카메라 추가" };
const VIEWS = ["1", "2", "3", "4", "5", "6", "8", "s1", "s2", "s3", "c1", "c2", "c3", "c4"];
const SEV = { red: { label: "빨강", tile: "err", chip: "err" }, orange: { label: "주황", tile: "warn", chip: "warn" }, yellow: { label: "노랑", tile: "", chip: "" } };
const KIND_ICON = { scene: "camera", kakao: "chat", call: "phone", doc: "doc", visit: "note", video: "camera" };
const KIND_LABEL = { scene: "집 CCTV", kakao: "카톡", call: "통화", doc: "문서", visit: "일지", video: "영상 프레임" };
const CAPY = "/assets/capybara/";
const SCENE_FILES_FOR_THUMBS = ["corpus/scenes/home-cctv.md", "corpus/scenes/home-cctv-video.md", "corpus/scenes/aihub167-fall.md"];
const STAGES = [
  { name: "기록 찾기", icon: "search", wait: "카톡 · 통화 · 장면 · 문서를 하이브리드 검색" },
  { name: "먼저 답", icon: "check-circle", wait: "찾은 근거로 번호 인용 답을 먼저 냄" },
  { name: "스스로 고침", icon: "retry", wait: "주장마다 근거를 다시 대조해 고침", fix: true },
  { name: "최종 답", icon: "check-circle", wait: "고친 답과 출처 확정" },
];

const $ = (id) => document.getElementById(id);
const esc = (s) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
const icon = (name) => `<svg><use href="/icons.svg#${name}"/></svg>`;
const KIND_LOGO = { kakao: "/assets/logos/kakaotalk.svg" };
const kindChip = (k) => `<span class="ds-chip home-kind home-kind--${k}">${KIND_LOGO[k] ? `<img class="home-kind-logo" src="${KIND_LOGO[k]}" alt="">` : icon(KIND_ICON[k] ?? "doc")}${KIND_LABEL[k] ?? k}</span>`;
const kindOfPath = (p) => p.includes("aihub") ? "video" : p.includes("/kakao/") ? "kakao" : p.includes("/calls/") ? "call" : p.includes("/scenes/") ? "scene" : p.includes("방문일지") ? "visit" : "doc";
const relPath = (p) => p.slice(Math.max(0, p.indexOf("corpus/")));
const dayLabel = (day) => `${day.slice(5)}(${WEEKDAY[new Date(`${day}T12:00`).getDay()]})`;
const refParts = (ref) => { const i = ref.lastIndexOf(":"); return [ref.slice(0, i), Number(ref.slice(i + 1))]; };
const stillIdOf = (e) => /\b(C\d+)\b/.exec(e.who ?? "")?.[1];

const row = ({ tile, tileClass = "", title, sub = "", meta = "", attrs = "", cls = "" }) => `<div class="ds-row ${cls}" ${attrs}>
  <span class="ds-tile ${tileClass}">${tile}</span>
  <span class="ds-row-text"><span class="ds-row-title">${title}</span>${sub ? `<span class="ds-row-sub">${sub}</span>` : ""}${meta ? `<span class="ds-row-meta">${meta}</span>` : ""}</span></div>`;

function shot(scene, size = "") {
  return `<figure class="home-shot ${size}${scene.warn ? " is-warn" : ""}${scene.src ? "" : " is-wait"}" data-scene="${scene.id}">
    ${scene.src ? `<img src="${scene.src}" alt="장면 ${scene.id} ${esc(scene.place)} ${scene.day} ${scene.time}" loading="lazy" onerror="this.parentNode.classList.add('is-wait'); this.remove()">` : ""}
    <span class="home-shot-wait">${scene.id} · ${esc(scene.place)}<br>그림 없음</span>
    <span class="home-shot-ai">AI 생성 연출</span>
    ${scene.warn ? '<span class="ds-chip ds-chip--err home-shot-warn">⚠ 주저앉음</span>' : ""}
  </figure>`;
}

const state = { events: [], signals: [], overview: null, scenes: [], sceneFileLines: {}, currentSignal: null, lastResults: [] };
const sceneById = (id) => state.scenes.find((s) => s.id === id);
const weekDays = () => state.overview?.week?.days ?? [];
const weekRange = (withDay = false) => { const w = state.overview?.week; if (!w) return ""; const f = withDay ? dayLabel : (d) => d.slice(5); return `${f(w.from)} ~ ${f(w.to)}`; };
const cameraPlaces = () => (state.overview?.cameras ?? []).map((c) => c.place);
const stamp = (iso) => { const d = new Date(iso); return iso ? `${dayLabel(iso.slice(0, 10))} ${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}` : "—"; };
const problems = {};

function toScene(e) {
  const id = stillIdOf(e);
  return { id, day: e.day.slice(5), dow: WEEKDAY[new Date(`${e.day}T12:00`).getDay()], time: e.at.slice(11, 16), place: (e.who ?? "").split(" CCTV")[0].trim(), text: e.text, warn: e.text.includes("⚠"), ref: e.ref, src: e.media?.src ?? null };
}

function renderToday() {
  const d = state.overview;
  const s = d.sources;
  $("band").innerHTML = icon("sparkle") + `<span>카톡 <b>${s.kakaoLines}줄</b> · 통화 <b>${s.calls}건</b> · 문서 <b>${s.docs}개</b> · 장면 <b>${s.scenes}개</b> · 영상 프레임 <b>${s.videoFrames}장</b>을 AutoRAG 한 색인에</span>`;
  $("todayLabel").textContent = dayLabel(d.today);
  const bySev = (sev) => state.signals.filter((x) => x.severity === sev);
  const shortTitle = (t) => t.split(" (")[0].split(" + ")[0];
  $("sigTones").innerHTML = ["red", "orange"].map((sev) => {
    const list = bySev(sev);
    return `<a class="ds-tone home-tone--${sev}" href="#2" data-pick="${esc(list[0]?.id ?? "")}"><span><span class="ds-tone-title">평소와 다른 신호 · ${SEV[sev].label}</span><br><span class="ds-tone-sub">이번 주 ${weekRange()}</span></span>
      <span><span class="ds-tone-num">${list.length}</span><br><span class="ds-tone-meta">${list.map((x) => esc(shortTitle(x.title))).join(" · ")}</span></span></a>`;
  }).join("") + `<a class="home-tone-quiet" href="#2"><b>${bySev("yellow").length}</b> 노랑 — ${bySev("yellow").map((x) => esc(x.title)).join(" · ")}</a>`;
  const { morning, evening } = d.meds;
  const took = (m) => m ? `${m.at.slice(11, 16)}` : "기록 없음";
  $("hello").textContent = `오늘 ${dayLabel(d.today)} 엄마는 아침 약(${took(morning)})${evening ? `과 저녁 약(${took(evening)})을 모두` : "을"} 드셨다고 가족방에 답하셨어요. 이번 주에는 평소와 다른 신호가 빨강 ${bySev("red").length}개 · 주황 ${bySev("orange").length}개 있어요.`;
  const medRow = (label, m) => m
    ? row({ tile: `<img src="${KIND_LOGO.kakao}" alt="카카오톡">`, tileClass: "home-tile-logo", title: `${label} · 먹었다`, sub: `엄마 「${esc(m.text)}」`, meta: `${m.at.slice(11, 16)} · 카톡 가족방`, attrs: `data-ref="${esc(m.ref)}" role="button"` })
    : row({ tile: icon("pill"), tileClass: "ds-tile--warn", title: `${label} · 기록 없음`, sub: "가족방에서 답을 못 찾았어요" });
  $("meds").innerHTML = medRow("아침 약", morning) + medRow("저녁 약", evening);
  const c = d.lastCall;
  $("lastCall").innerHTML = c ? `${row({ tile: icon("phone"), title: `${c.at.slice(5, 10)} ${c.at.slice(11, 16)} 통화`, sub: `「${esc(c.text.slice(0, CALL_PREVIEW_CHARS))}…」`, meta: "Qwen 받아쓰기 · 원문 보기", attrs: `data-ref="${esc(c.ref)}" role="button"`, cls: "home-row-wrap" })}<audio class="app-audio" controls src="${c.audio}"></audio>` : "";
  const last = state.scenes.at(-1);
  $("lastScene").innerHTML = last ? `<div class="ds-card home-scene-card" data-open-scene="${last.id}" role="button">${shot(last)}
    <p class="home-scene-meta"><b>${last.day}(${last.dow}) ${last.time} · ${esc(last.place)}</b></p><p class="home-scene-text">${esc(last.text)}</p></div>` : "";
  const kakaoToday = state.events.filter((e) => e.day === d.today && e.kind === "kakao");
  $("todayKakaoCount").textContent = `${kakaoToday.length}줄 중 마지막 ${Math.min(TODAY_KAKAO_ROWS, kakaoToday.length)}줄`;
  $("todayKakao").innerHTML = kakaoToday.slice(-TODAY_KAKAO_ROWS).map((e) => row({ tile: icon("chat"), title: esc(e.who), sub: esc(e.text), meta: e.at.slice(11, 16), attrs: `data-ref="${esc(e.ref)}" role="button"`, cls: "home-row-wrap" })).join("");
}

function problemView(s) {
  if (!(s.id in problems)) {
    problems[s.id] = null;
    fetch(`/api/signals/${encodeURIComponent(s.id)}/problem`).then((r) => r.ok ? r.json() : null).then((p) => { problems[s.id] = p; if (state.currentSignal === s.id) renderSignals(); }).catch(() => {});
  }
  const hit = problems[s.id]?.hit;
  if (!hit) return '<div class="home-problem"><span class="ds-label">무엇이 문제였나</span><p class="home-problem-text"><i class="ds-spin"></i> 근거를 찾는 중</p></div>';
  const when = hit.label ?? `${hit.day.slice(5)} ${hit.at.slice(11, 16)}`;
  const m = hit.media;
  const media = m ? `<figure class="home-shot${m.warn ? " is-warn" : ""}"${hit.ref ? ` data-ref="${esc(hit.ref)}" role="button"` : ""}><img src="${m.src}" alt="${esc(m.label ?? "")}" onerror="this.parentNode.remove()"><span class="home-shot-ai">AI 생성 연출</span>${m.warn ? '<span class="ds-chip ds-chip--err home-shot-warn">⚠ 주저앉음</span>' : ""}</figure>` : "";
  return `<div class="home-problem"><span class="ds-label">무엇이 문제였나</span>${media}
    <p class="home-problem-text">${kindChip(hit.kind)} <b>${esc(when)}</b> ${esc(hit.text)}</p></div>`;
}

function renderSignals() {
  const sigs = state.signals;
  if (!state.currentSignal || !sigs.some((s) => s.id === state.currentSignal)) state.currentSignal = sigs[0]?.id;
  $("navSig").textContent = sigs.filter((s) => s.severity !== "yellow").length;
  $("sigList").innerHTML = sigs.map((s) => row({
    tile: icon(s.severity === "yellow" ? "pulse" : "alert") + (s.severity === "yellow" ? '<i class="ds-tile-dot"></i>' : ""),
    tileClass: SEV[s.severity]?.tile ? `ds-tile--${SEV[s.severity].tile}` : "",
    title: esc(s.title),
    sub: `평소 ${esc(s.usual)} → 이번 주 ${esc(s.thisWeek)}`,
    meta: `${SEV[s.severity]?.label ?? ""} · 근거 ${s.evidence.length}`,
    attrs: `data-sig="${s.id}" role="button"`,
    cls: s.id === state.currentSignal ? "is-active" : "",
  })).join("");
  document.querySelectorAll("[data-sig]").forEach((el) => el.onclick = () => { state.currentSignal = el.dataset.sig; renderSignals(); });
  const s = sigs.find((x) => x.id === state.currentSignal);
  if (!s) return;
  const shownRef = problems[s.id]?.hit?.ref;
  const ev = s.evidence.map((e, i) => {
    const sc = e.ref !== shownRef && e.kind === "scene" && sceneById(stillIdOf(e));
    const frame = e.ref !== shownRef && e.kind === "video" ? thumbForLine(refParts(e.ref)[0], `${e.label ?? ""}`, e) : null;
    const when = e.label ?? `${e.day.slice(5)} ${e.at.slice(11, 16)}`;
    return `<div class="home-ev" data-ref="${esc(e.ref)}" role="button">${row({ tile: `<span class="ds-cite${i === 0 ? " is-on" : ""}">${i + 1}</span>`, title: `${kindChip(e.kind)} ${esc(when)}`, sub: esc(e.text), cls: "home-row-wrap" })}${sc ? shot(sc, "home-shot--ev") : ""}${frame ? `<figure class="home-shot home-shot--ev${e.text.includes("⚠") ? " is-warn" : ""}"><img src="${frame.src}" alt="" loading="lazy" onerror="this.parentNode.remove()"></figure>` : ""}</div>`;
  }).join("");
  $("sigDetail").innerHTML = `
    <div class="home-detail-head"><img class="home-capy home-capy--sm" src="${CAPY}cap-14.png" alt="" onerror="this.remove()"><span class="ds-chip ${SEV[s.severity]?.chip ? `ds-chip--${SEV[s.severity].chip}` : ""}">${SEV[s.severity]?.label ?? ""}</span><h2 class="home-detail-title">${esc(s.title)}</h2><button class="ds-button ds-button--solid home-alert-btn" type="button">${icon("alert")}이 신호 알림 받기</button></div>
    ${problemView(s)}
    <div class="home-compare"><div><span class="ds-label">평소</span><p>${esc(s.usual)}</p></div><div class="is-now"><span class="ds-label">이번 주</span><p>${esc(s.thisWeek)}</p></div></div>
    <div class="ds-sec-head"><span>근거 줄 <small>${s.evidence.length}개 · 누르면 원문</small></span></div><div class="ds-rows home-evs">${ev}</div>
    <div class="ds-sec-head"><span class="home-sec-capy"><img class="home-capy home-capy--sm" src="${CAPY}cap-04.png" alt="" onerror="this.remove()">집 개선안</span></div>
    <div class="ds-choices">${s.homeFixes.map((f) => `<div class="ds-choice home-fix"><span>${esc(f)}</span></div>`).join("")}</div>`;
}

function renderWeek() {
  const signalRefs = new Set(state.signals.flatMap((s) => s.evidence.map((e) => e.ref)));
  $("legend").innerHTML = ["scene", "kakao", "call", "doc", "visit"].map(kindChip).join("");
  $("week").innerHTML = weekDays().map((day) => {
    const dayEvents = state.events.filter((e) => e.day === day);
    const scenes = state.scenes.filter((s) => `2026-${s.day}` === day);
    const kakao = dayEvents.filter((e) => e.kind === "kakao");
    const calls = dayEvents.filter((e) => e.kind === "call");
    const docs = dayEvents.filter((e) => e.kind === "doc");
    const visit = dayEvents.find((e) => e.kind === "visit");
    const prescription = docs.some((e) => e.text.includes("처방"));
    const keyKakao = $("allKakao").checked ? kakao : kakao.filter((e) => signalRefs.has(e.ref));
    const flagged = dayEvents.some((e) => signalRefs.has(e.ref));
    const line = (e, label) => `<p class="${signalRefs.has(e.ref) ? "is-sig" : ""}" data-ref="${esc(e.ref)}" role="button"><span>${label}</span>${esc(e.text.slice(0, DAY_LINE_CHARS))}${e.text.length > DAY_LINE_CHARS ? "…" : ""}</p>`;
    return `<div class="home-day${prescription || flagged ? " is-marked" : ""}">
      <div class="ds-sec-head home-day-head" data-day="${day}" role="button"><span>${day.slice(5)} <small>${WEEKDAY[new Date(`${day}T12:00`).getDay()]}</small></span><small class="app-day-sum">요약</small></div>
      ${prescription ? `<span class="ds-chip ds-chip--warn home-day-mark">${icon("alert")}처방 변경</span>` : ""}
      <div class="home-day-scenes">${scenes.map((s) => `<div class="home-day-scene" data-open-scene="${s.id}" role="button">${shot(s, "home-shot--thumb")}<span>${s.time} ${esc(s.place)}${s.warn ? " ⚠" : ""}</span></div>`).join("") || `<span class="home-day-none"><img class="home-capy home-capy--sm" src="${CAPY}cap-23.png" alt="" onerror="this.remove()">장면 없음</span>`}</div>
      <div class="home-day-chips"><span class="ds-chip home-kind home-kind--kakao">${icon("chat")}카톡 ${kakao.length}줄</span>${calls.length ? `<span class="ds-chip home-kind home-kind--call">${icon("phone")}통화 ${calls.length}</span>` : ""}${docs.length ? `<span class="ds-chip home-kind home-kind--doc">${icon("doc")}문서 ${docs.length}</span>` : ""}</div>
      <div class="home-day-lines">
        ${keyKakao.map((e) => line(e, `${e.at.slice(11, 16)} ${e.who}`)).join("")}
        ${calls.map((e) => line(e, `${e.at.slice(11, 16)} 통화`)).join("")}
        ${docs.map((e) => line(e, "문서")).join("")}
        ${visit ? line(visit, "일지") : ""}
      </div></div>`;
  }).join("");
}

async function showSummary(range) {
  const label = range === "week" ? "한 주" : dayLabel(range);
  $("summary").hidden = false;
  $("summary").innerHTML = `<p class="home-answer-tag"><span class="ds-chip ds-chip--run"><i class="ds-spin"></i>Qwen 이 ${label} 기록을 요약하는 중</span></p>`;
  const d = await (await fetch(`/api/summary?range=${encodeURIComponent(range)}`)).json();
  $("summary").innerHTML = `<p class="home-answer-tag"><span class="ds-chip ds-chip--ok">${label} 요약 · Qwen ${esc(d.model)}</span></p><p class="app-pre">${esc(d.summary)}</p>`;
}

function renderCams() {
  $("camsSub").textContent = `카메라 ${cameraPlaces().length}대 · 장면 ${state.scenes.length}개`;
  $("cams").innerHTML = cameraPlaces().map((cam) => {
    const scenes = state.scenes.filter((s) => s.place === cam);
    const latest = scenes.at(-1);
    if (!latest) return "";
    return `<article class="ds-card home-cam">
      <header class="home-cam-head"><span class="home-live"></span><b>${cam}</b><span class="ds-row-meta">CCTV · 장면 ${scenes.length}</span></header>
      <div data-open-scene="${latest.id}" role="button">${shot(latest)}</div>
      <div class="home-cam-list">${scenes.map((s) => `<div class="home-cam-scene${s.warn ? " is-warn" : ""}" data-open-scene="${s.id}" role="button">
        <b>${s.id} · ${s.day} ${s.time}${s.warn ? ' <span class="ds-chip ds-chip--err">⚠ 주저앉음</span>' : ""}</b><p>${esc(s.text)}</p></div>`).join("")}</div>
    </article>`;
  }).join("");
}

const HOME_CLIP_LINE = /^- (\d{4}-\d{2}-\d{2})\((.)\) (\d{2}:\d{2}) · (.+?) CCTV 영상 (C\d+) \[\+(\d+)초\] (.+)$/;
const VIDEO_LINE = /^- \[(\d{2}):(\d{2})\] (.+)$/;
const frameSecond = (mm, ss) => String(Number(mm) * 60 + Number(ss)).padStart(4, "0");

function renderClips() {
  const lines = state.sceneFileLines["corpus/scenes/home-cctv-video.md"] ?? [];
  const clips = new Map();
  lines.forEach((line, i) => {
    const m = HOME_CLIP_LINE.exec(line);
    if (!m) return;
    const [, day, weekday, time, place, id, offset, desc] = m;
    if (!clips.has(id)) clips.set(id, { day, weekday, time, place, lines: [] });
    clips.get(id).lines.push({ offset, desc, ref: `corpus/scenes/home-cctv-video.md:${i + 1}` });
  });
  $("clips").innerHTML = SHOWN_CLIPS.filter((id) => clips.has(id)).map((id) => {
    const c = clips.get(id);
    const warn = c.lines.some((l) => l.desc.includes("⚠"));
    return `<article class="ds-card app-clip${warn ? " is-warn" : ""}">
      <header class="home-cam-head"><span class="home-live"></span><b>${id} · ${esc(c.place)}</b><span class="ds-row-meta">${c.day.slice(5)}(${c.weekday}) ${c.time}${warn ? ' · <span class="ds-chip ds-chip--err">⚠ 주저앉음</span>' : ""}</span></header>
      <video controls muted playsinline preload="metadata" src="/clips/${id}.mp4"></video>
      <ol class="app-clip-lines">${c.lines.map((l) => `<li class="${l.desc.includes("⚠") ? "is-warn" : ""}" data-ref="${l.ref}" role="button"><span>+${l.offset}초</span>${esc(l.desc)}</li>`).join("")}</ol>
    </article>`;
  }).join("");
}

function renderPublicVideo() {
  const lines = state.sceneFileLines["corpus/scenes/aihub167-fall.md"] ?? [];
  const frames = lines.map((line, i) => ({ m: VIDEO_LINE.exec(line), ref: `corpus/scenes/aihub167-fall.md:${i + 1}` })).filter((x) => x.m)
    .map(({ m, ref }) => ({ mm: m[1], ss: m[2], desc: m[3], ref, warn: m[3].includes("⚠") }));
  const card = (f) => `<figure class="app-frame${f.warn ? " is-warn" : ""}" data-ref="${f.ref}" role="button"><img loading="lazy" src="/frames/aihub167-fall/${frameSecond(f.mm, f.ss)}.jpg" alt="" onerror="this.remove()"><figcaption><b>${f.mm}:${f.ss}</b> ${esc(f.desc)}</figcaption></figure>`;
  const warnIdx = frames.map((f, i) => f.warn ? i : -1).filter((i) => i >= 0);
  const focus = new Set();
  warnIdx.forEach((i) => { for (let k = i - 2; k <= i + 2; k++) if (frames[k]) focus.add(k); });
  $("fallFrames").innerHTML = [...focus].sort((a, b) => a - b).map((i) => card(frames[i])).join("");
  $("frames").innerHTML = frames.map(card).join("");
}

function thumbForLine(path, line, event) {
  if (event?.media?.src) return { src: event.media.src, label: event.media.label ?? event.label ?? "" };
  const still = /장면 (C\d+) —/.exec(line);
  if (path.endsWith("home-cctv.md") && still) { const sc = sceneById(still[1]); return sc?.src ? { src: sc.src, label: still[1] } : null; }
  const clip = /CCTV 영상 (C\d+) \[\+(\d+)초\]/.exec(line) ?? (event && /(C\d+) 영상 \+(\d+)초/.exec(event.label ?? ""));
  if (clip) return { src: `/frames/home-${clip[1]}/${clip[2].padStart(4, "0")}.jpg`, label: `${clip[1]} +${clip[2]}초` };
  const video = /^- \[(\d{2}):(\d{2})\]/.exec(line) ?? (event && /시험 영상 (\d{2}):(\d{2})/.exec(event.label ?? ""));
  if (video) return { src: `/frames/aihub167-fall/${frameSecond(video[1], video[2])}.jpg`, label: `${video[1]}:${video[2]}` };
  return null;
}

function citationThumbs(path, locations) {
  const lines = state.sceneFileLines[path];
  if (!lines) return [];
  const thumbs = [];
  for (const { lineStart, lineEnd } of locations) {
    for (let n = lineStart; n <= (lineEnd ?? lineStart) && thumbs.length < MAX_THUMBS * 3; n++) {
      const line = lines[n - 1] ?? "";
      const thumb = thumbForLine(path, line);
      if (thumb) thumbs.push({ ...thumb, warn: line.includes("⚠") });
    }
  }
  return [...thumbs.filter((t) => t.warn), ...thumbs.filter((t) => !t.warn)].slice(0, MAX_THUMBS);
}
const thumbsHtml = (thumbs) => thumbs.length ? `<div class="app-thumbs">${thumbs.map((t) => `<figure class="${t.warn ? "is-warn" : ""}"><img loading="lazy" src="${t.src}" alt="" onerror="this.parentElement.remove()"><figcaption>${t.warn ? "⚠ " : ""}${esc(t.label)}</figcaption></figure>`).join("")}</div>` : "";

function drawer(title, html) {
  $("drawerTitle").innerHTML = title;
  $("drawerBody").innerHTML = html;
  $("app").dataset.drawer = "open";
  const mark = $("drawerBody").querySelector("mark");
  if (mark) mark.scrollIntoView({ block: "center" });
}
function closeDrawer() { delete $("app").dataset.drawer; }

async function showSource(path, lineStart, lineEnd, citeNumber) {
  const text = await (await fetch(`/api/source?path=${encodeURIComponent(path)}`)).text();
  const lines = text.split("\n");
  const focusLine = lineStart ? lines[lineStart - 1] ?? "" : "";
  const thumb = thumbForLine(path, focusLine);
  let media = thumb ? `<div class="ds-card home-drawer-card"><figure class="home-shot${focusLine.includes("⚠") ? " is-warn" : ""}"><img src="${thumb.src}" alt="" onerror="this.parentNode.remove()"><span class="home-shot-ai">${path.includes("aihub167") ? "AI Hub 167" : "AI 생성 연출"}</span></figure></div>` : "";
  const audio = /^corpus\/calls\/(call-\d{8}-\d{4})\.md$/.exec(path);
  if (audio) media = `<audio class="app-audio" controls src="/calls/${audio[1]}.m4a"></audio>`;
  const kind = kindOfPath(path);
  const body = lines.map((line, i) => {
    const n = i + 1;
    const html = `<span class="app-ln">${n}</span>${esc(line)}`;
    return lineStart && n >= lineStart && n <= (lineEnd || lineStart) ? `<mark>${html}</mark>` : html;
  }).join("\n");
  const where = lineStart ? ` · ${lineStart}${lineEnd && lineEnd !== lineStart ? `~${lineEnd}` : ""}행` : "";
  drawer(`${citeNumber ? `<span class="ds-cite is-on">${citeNumber}</span> ` : ""}${esc(path.split("/").pop())}`,
    `${media}<p class="home-drawer-meta">${kindChip(kind)}<b>${esc(path)}${where}</b></p><pre class="ds-quote app-source">${body}</pre>`);
}

function openScene(id) {
  const sc = sceneById(id);
  if (!sc) return;
  const [path, line] = refParts(sc.ref);
  showSource(path, line, line);
}

function renderAnswerText(text) {
  return esc(text)
    .replace(/\*\*(.+?)\*\*/g, "<b>$1</b>")
    .replace(/\[(\d+)\]/g, '<button class="ds-cite home-cite" data-cite="$1" type="button">$1</button>')
    .replace(/\n/g, "<br>");
}

function renderSources(results) {
  state.lastResults = results;
  const items = results.map((r) => {
    const path = relPath(r.source ?? "");
    const kind = kindOfPath(path);
    const thumbs = citationThumbs(path, r.locations ?? []);
    const loc = (r.locations ?? []).map((l) => `${l.lineStart}~${l.lineEnd}행`).join(", ");
    return { r, path, kind, thumbs, loc };
  });
  $("sources").innerHTML = items.map(({ r, path, kind, thumbs, loc }) => `<button class="ds-linkcard ds-linkcard--quiet home-src" data-cite="${r.number}" type="button">${thumbs[0] ? `<figure class="home-shot home-shot--fav${thumbs[0].warn ? " is-warn" : ""}"><img src="${thumbs[0].src}" alt="" onerror="this.parentNode.remove()"></figure>` : `<span class="ds-fav">${KIND_LABEL[kind]}</span>`}
      <span class="ds-linkcard-text"><span class="ds-linkcard-title"><span class="ds-cite">${r.number}</span> ${esc(r.title ?? path)}</span><span class="ds-linkcard-sub">${esc(path)}${loc ? ` · ${loc}` : ""}</span></span></button>`).join("");
  $("srcCount").textContent = `${results.length}개`;
  $("srcRows").innerHTML = items.map(({ r, path, kind, thumbs, loc }) => `<div class="app-src-row">${row({ tile: `<span class="ds-cite">${r.number}</span>`, title: `${kindChip(kind)} ${esc(r.title ?? path)}`, sub: esc(r.summary ?? ""), meta: `${esc(path)}${loc ? ` · ${loc}` : ""}`, attrs: `data-cite="${r.number}" role="button"`, cls: "home-row-wrap" })}${thumbsHtml(thumbs)}</div>`).join("");
  $("srcWait").hidden = true;
  $("srcDone").hidden = false;
  $("srcToggleCount").textContent = `${results.length}개`;
  $("srcToggle").hidden = false;
}

function openCite(n) {
  const r = state.lastResults.find((x) => Number(x.number) === Number(n));
  if (!r) return;
  document.querySelectorAll("[data-cite]").forEach((el) => el.classList.toggle("is-active", Number(el.dataset.cite) === Number(n)));
  showSource(relPath(r.source ?? ""), r.locations?.[0]?.lineStart, r.locations?.[0]?.lineEnd, n);
}

const live = { source: null, timer: null, started: 0, stages: [], revisions: [], finished: false, failed: false, log: [], replay: null, replaySeconds: 0 };
let recordings = [];

function stageHtml(stage, i) {
  const s = live.stages[i];
  const tile = stage.fix && s.state !== "wait" ? `<img class="home-capy home-capy--tile" src="${CAPY}cap-14.png" alt="스스로 고침" onerror="this.outerHTML='<span class=&quot;ds-tile ds-tile--warn&quot;>${icon(stage.icon).replace(/"/g, "&quot;")}</span>'">`
    : s.state === "done" ? `<span class="ds-tile ds-tile--ok">${icon(stage.icon)}</span>`
    : s.state === "err" ? `<span class="ds-tile ds-tile--err">${icon("alert")}</span>`
    : `<span class="ds-tile">${s.state === "run" ? '<i class="ds-spin"></i>' : icon(stage.icon)}</span>`;
  const chip = s.state === "done" ? `<span class="ds-chip ds-chip--${stage.fix ? "warn" : "ok"}">${esc(s.chip ?? "끝")}</span>`
    : s.state === "run" ? `<span class="ds-chip ds-chip--run">${stage.fix ? '<i class="ds-spin"></i>' : ""}진행 중</span>`
    : s.state === "err" ? '<span class="ds-chip ds-chip--err">멈춤</span>' : "";
  const sub = s.sub ?? (s.state === "wait" ? "대기" : stage.wait);
  return `<div class="ds-tool home-stage is-${s.state}${stage.fix ? " home-tool-fix" : ""}">${tile}
    <span class="home-tool-text"><b>${i + 1} · ${stage.name}</b><span class="home-stage-sub">${esc(sub)}</span></span>${chip}</div>`;
}
function renderStages() { $("stages").innerHTML = STAGES.map(stageHtml).join(""); }
function setStage(i, stateName, sub, chip) {
  Object.assign(live.stages[i], { state: stateName }, sub !== undefined ? { sub } : {}, chip !== undefined ? { chip } : {});
  renderStages();
}
function appendLog(line, cls = "plain") {
  live.log.push(`<span class="home-log-${cls}">${esc(line)}</span>`);
  $("log").innerHTML = live.log.join("\n");
  $("log").scrollTop = $("log").scrollHeight;
}
const elapsedSeconds = () => Math.round((Date.now() - live.started) / 1000);
const eventSeconds = (d) => {
  if (d.replayMs === undefined) return elapsedSeconds();
  live.replaySeconds = Math.round(d.replayMs / 1000);
  return live.replaySeconds;
};
function tick() {
  if (live.replay) {
    const original = live.replay.originalSeconds;
    $("elapsed").textContent = `기록 ${live.replaySeconds}초 / 원래 ${original}초`;
    $("bar").setAttribute("style", `--v:${live.finished ? 1 : Math.min(live.replaySeconds / original, 1).toFixed(3)}`);
    $("slow").textContent = "";
    return;
  }
  const s = elapsedSeconds();
  $("elapsed").textContent = `${s}초 · 보통 2~4분`;
  $("bar").setAttribute("style", `--v:${live.finished && !live.failed ? 1 : Math.min(s / EXPECT_SECONDS, 1).toFixed(3)}`);
  $("slow").textContent = !live.finished && s > SLOW_AFTER_SECONDS ? "조금 더 걸리고 있어요 — 기록이 많은 질문은 1분이 넘기도 해요" : "";
}
function setAgentState() {
  $("agentState").innerHTML = live.failed ? '<span class="ds-chip ds-chip--err">오류</span>'
    : live.finished ? '<span class="ds-chip ds-chip--ok">끝</span>' : '<span class="ds-chip ds-chip--run"><i class="ds-spin"></i>답을 만드는 중</span>';
}
function scrollToEnd() { $("scroll").scrollTop = $("scroll").scrollHeight; }

function revisionNote() {
  if (live.revisions.length === 0) return "";
  return live.revisions.map((r) => `<p class="home-fix-note">${icon("retry")}스스로 고침(${esc(r.op ?? "")}) · ${r.original ? `<del>${esc(String(r.original).slice(0, 40))}</del> → ` : ""}${r.replacement ? `<ins>${esc(String(r.replacement).slice(0, 40))}</ins> · ` : ""}${esc(r.reason ?? "")}</p>`).join("");
}

function showFailure(question) {
  const active = live.stages.findIndex((x) => x.state === "run");
  if (active >= 0) setStage(active, "err", "여기서 멈췄어요");
  $("bar").classList.add("ds-progress--err");
  $("answer").innerHTML = `<p class="home-answer-tag"><span class="ds-chip ds-chip--err">${icon("alert")}오류</span></p><p>답을 만들지 못했어요. 질문을 조금 바꿔 다시 물어봐 주세요</p>
    <button class="ds-button ds-button--solid home-ask-again" type="button" data-again="${esc(question)}">${icon("retry")}다시 묻기</button>`;
}

function ask(question, mode = "live") {
  if (!question) return;
  live.source?.close();
  clearInterval(live.timer);
  if (location.hash !== "#3") location.hash = "3";
  closeDrawer();
  Object.assign(live, { started: Date.now(), stages: STAGES.map(() => ({ state: "wait" })), revisions: [], finished: false, failed: false, log: [], replay: null, replaySeconds: 0 });
  $("qInput").value = "";
  $("q").textContent = question;
  $("qMsg").hidden = false; $("agentMsg").hidden = false; $("answerMsg").hidden = false;
  $("answer").innerHTML = '<span class="ds-typing" aria-label="답을 만드는 중"><i></i><i></i><i></i></span>';
  $("sources").innerHTML = ""; $("srcWait").hidden = false; $("srcDone").hidden = true; $("srcCount").textContent = "";
  $("engine").textContent = "";
  $("bar").classList.remove("ds-progress--err");
  $("log").innerHTML = "";
  setStage(0, "run");
  setAgentState(); tick();
  live.timer = setInterval(tick, TICK_MS);
  const source = new EventSource(`/api/ask?q=${encodeURIComponent(question)}${mode === "replay" ? "&mode=replay" : ""}`);
  live.source = source;
  source.addEventListener("start", (e) => {
    const d = JSON.parse(e.data);
    live.replay = d.replay ?? null;
    $("engine").textContent = `engine: ${d.host}`;
    appendLog(`$ ${d.command}   # engine: ${d.host} · model: qwen/${d.model}`, "cmd");
  });
  source.addEventListener("agent", (e) => {
    const d = JSON.parse(e.data);
    const s = eventSeconds(d);
    if (d.type === "progress") {
      const active = live.stages.findIndex((x) => x.state === "run");
      if (active >= 0) setStage(active, "run", d.text);
      const last = live.log.at(-1) ?? "";
      if (last.includes("home-log-plain") && d.text.startsWith(last.replace(/<[^>]+>/g, "").replace(/^\[\d+s\] /, "").slice(0, 12))) live.log.pop();
      appendLog(`[${s}s] ${d.text}`);
      return;
    }
    if (d.type === "preliminary") {
      setStage(0, "done", undefined, "근거 찾음");
      setStage(1, "done", `${s}초에 먼저 답`, "preliminary answer");
      setStage(2, "run", "답의 주장마다 원문과 다시 대조하는 중");
      appendLog(`[${s}s] preliminary answer`, "done");
      if (d.response?.answer) {
        $("answer").innerHTML = `<p class="home-answer-tag"><span class="ds-chip ds-chip--run">먼저 찾은 답 — 에이전트가 더 확인하는 중 · ${s}초</span></p><p>${renderAnswerText(d.response.answer)}</p>`;
        scrollToEnd();
      }
      if (d.response?.results) renderSources(d.response.results);
      return;
    }
    if (d.type === "revision") {
      live.revisions.push(d.revision ?? {});
      if (live.stages[1].state !== "done") { setStage(0, "done", undefined, "근거 찾음"); setStage(1, "done", undefined, "preliminary answer"); }
      setStage(2, "run", `${live.revisions.length}건 고침 · ${d.revision?.reason ?? ""}`);
      appendLog(`[${s}s] revision(${d.revision?.op ?? ""}) — ${d.revision?.reason ?? ""}`, "fix");
      const tag = $("answer").querySelector(".home-answer-tag");
      if (tag) tag.innerHTML = '<span class="ds-chip ds-chip--warn">고치는 중</span>';
      $("answer").querySelectorAll(".home-fix-note").forEach((x) => x.remove());
      $("answer").insertAdjacentHTML("beforeend", revisionNote());
      return;
    }
    const response = d.response ?? d;
    if (response.answer) {
      setStage(0, "done", undefined, "근거 찾음");
      if (live.stages[1].state !== "done") setStage(1, "done", "먼저 답 없이 바로 최종 답", "—");
      setStage(2, "done", live.revisions.length ? `${live.revisions.length}건 고침` : "고칠 것 없음", live.revisions.length ? `revision ×${live.revisions.length}` : "그대로");
      setStage(3, "done", `근거 ${response.results?.length ?? 0}건 · ${s}초`, "final answer");
      appendLog(`[${s}s] final answer`, "done");
      $("answer").innerHTML = `<p class="home-answer-tag"><span class="ds-chip ds-chip--ok">최종 답 · ${s}초</span>${live.replay ? `<span class="ds-chip">${icon("retry")}다시 보기 — ${esc(live.replay.recordedAt)} 실제 실행 기록</span>` : ""}</p><p>${renderAnswerText(response.answer)}</p>${revisionNote()}`;
      if (response.results) renderSources(response.results);
      scrollToEnd();
    }
  });
  source.addEventListener("done", (e) => {
    const d = JSON.parse(e.data);
    live.finished = true;
    live.failed = d.exitCode !== 0;
    clearInterval(live.timer);
    tick();
    appendLog(`exit ${d.exitCode} · ${d.seconds}s${d.stderr?.length ? ` · ${d.stderr.join(" | ")}` : ""}`, live.failed ? "err" : "done");
    if (live.failed) showFailure(question);
    else {
      const tag = $("answer").querySelector(".home-answer-tag .ds-chip--ok");
      if (tag) tag.textContent = `최종 답 · ${d.seconds}초`;
    }
    setAgentState();
    source.close();
  });
  source.onerror = () => {
    if (live.finished) return;
    source.close();
    live.finished = true; live.failed = true;
    clearInterval(live.timer);
    appendLog("연결이 끊겼어요", "err");
    showFailure(question);
    setAgentState();
  };
}

function renderChips() {
  $("sampleChips").innerHTML = '<span class="ds-label">이렇게 물어보세요</span>' + SAMPLE_QUESTIONS.map((q) => `<button class="ds-chip home-ask-chip" type="button" data-ask="${esc(q)}">${esc(q)}</button>`).join("")
    + (recordings.length ? '<span class="ds-label">다시 보기 — 실제 실행 기록</span>' + recordings.map((r) => `<button class="ds-chip home-ask-chip" type="button" data-replay="${esc(r.question)}">${icon("retry")}${esc(r.question)} · 원래 ${r.seconds}초</button>`).join("") : "");
  $("mmRows").innerHTML = MULTIMODAL_TEST.map((r) => `<div class="app-mm-row"><b>「${esc(r.query)}」</b><span class="${r.warn ? "app-warn" : ""}">${r.warn ? "⚠ " : ""}${esc(r.hit)}</span><small>${esc(r.note)}</small><div class="app-mm-imgs">${r.images.map((src) => `<img loading="lazy" src="${src}" alt="" onerror="this.remove()">`).join("")}</div></div>`).join("");
}

function renderConnect() {
  const s = state.overview.sources;
  Object.entries({ mapScenes: `장면 ${s.scenes} · 프레임 ${s.videoFrames}`, mapKakao: `메시지 ${s.kakaoLines}줄`, mapCalls: `통화 ${s.calls}건`, mapDocs: `문서 ${s.docs}개` }).forEach(([id, value]) => { $(id).textContent = value; });
  const o = state.overview, last = o.sourcesLast ?? {};
  const lastCam = [...(o.cameras ?? [])].sort((a, b) => a.lastAt.localeCompare(b.lastAt)).at(-1);
  $("sigRange").textContent = weekRange();
  $("weekRange").textContent = weekRange(true);
  $("svcCamMeta").textContent = `${cameraPlaces().length}대 · 장면 ${s.scenes}`;
  $("mapIndexAt").textContent = `마지막 색인 ${stamp(o.index?.at)}`;
  $("connCamMeta").textContent = `장면 ${s.scenes} · 프레임 ${s.videoFrames}${lastCam ? ` · 마지막 장면 ${stamp(lastCam.lastAt)} ${lastCam.place}` : ""}`;
  $("connKakaoMeta").textContent = `가족방.txt · 메시지 ${s.kakaoLines}줄 · 마지막 대화 ${stamp(last.kakao)}`;
  $("connCallsMeta").textContent = `${s.calls}건 · 마지막 통화 ${stamp(last.call)}`;
  $("connDocsMeta").textContent = `${s.docs}개 · 마지막 문서 ${stamp(last.doc)} · 방문 일지 ${stamp(last.visit)}`;
  $("svcKakaoMeta").textContent = `메시지 ${s.kakaoLines}줄`;
  $("svcCallsMeta").textContent = `통화 ${s.calls}건`;
  $("svcDocsMeta").textContent = `문서 ${s.docs}개`;
  const fileRow = (fav, label, ref) => `<div class="ds-file home-file-row" data-ref="${esc(ref)}" role="button"><span class="ds-fav">${fav}</span>${label}</div>`;
  const when = (e) => `${e.day.slice(5)} ${e.at.slice(11, 16)}`;
  $("callFiles").innerHTML = state.events.filter((e) => e.kind === "call").map((e) => fileRow("M4A", `${when(e)} ${esc(e.party ?? "통화")}`, e.ref)).join("");
  const docsByFile = new Map();
  state.events.filter((e) => e.kind === "doc" || e.kind === "visit").forEach((e) => {
    const file = refParts(e.ref)[0];
    const seen = docsByFile.get(file);
    if (!seen) docsByFile.set(file, { first: e, last: e });
    else seen.last = e;
  });
  $("docFiles").innerHTML = [...docsByFile.values()].map(({ first, last }) => first.kind === "visit"
    ? fileRow("일지", `요양보호사 방문 일지 ${first.day.slice(5)}~${last.day.slice(5)}`, first.ref)
    : fileRow("문서", `${esc(first.text)} ${first.day.slice(5)}`, first.ref)).join("");
  $("camRows").innerHTML = cameraPlaces().map((cam) => {
    const scenes = state.scenes.filter((x) => x.place === cam);
    const latest = scenes.at(-1);
    return latest ? `<div class="home-cam-mini" data-open-scene="${latest.id}" role="button">${shot(latest, "home-shot--thumb")}<b>${cam}</b><span>장면 ${scenes.length} · 마지막 ${latest.day} ${latest.time}</span></div>` : "";
  }).join("");
}

function applyServiceName() {
  document.querySelectorAll("[data-service-name]").forEach((el) => { el.textContent = SERVICE_NAME; });
  document.title = `${SERVICE_NAME} — 부모님 집 영상·카톡·통화·진료 기록을 한 곳에`;
}

function show(view) {
  const n = Number(view) || view;
  if ($("app").dataset.view !== String(n === 4 ? 3 : n)) $("app").removeAttribute("data-panel-open");
  $("app").dataset.view = String(n === 4 ? 3 : n);
  document.querySelectorAll("[data-step]").forEach((li) => li.classList.toggle("is-on", li.dataset.step === view));
  document.querySelectorAll("[data-go]").forEach((a) => a.classList.toggle("is-active", Number(a.dataset.go) === (n === 4 ? 3 : n)));
  $("crumb").textContent = VIEW_NAMES[n] ?? VIEW_NAMES[1];
  if (n !== 3 && n !== 4) $("scroll").scrollTop = 0;
  if (n !== 4) closeDrawer();
  if (n === 4 && state.lastResults.length) openCite(state.lastResults[0].number);
}

document.addEventListener("click", (e) => {
  const cite = e.target.closest("[data-cite]");
  if (cite) { openCite(cite.dataset.cite); return; }
  const svc = e.target.closest("[data-svc]");
  if (svc && svc.id !== "connect") { $("connect").dataset.svc = svc.dataset.svc; document.querySelectorAll(".home-svc").forEach((b) => b.classList.toggle("is-active", b === svc)); return; }
  if (e.target.closest(".home-src-toggle")) { $("app").toggleAttribute("data-panel-open"); return; }
  const pick = e.target.closest("[data-pick]");
  if (pick?.dataset.pick) { state.currentSignal = pick.dataset.pick; renderSignals(); }
  const askChip = e.target.closest("[data-ask]");
  if (askChip) { ask(askChip.dataset.ask); return; }
  const again = e.target.closest("[data-again]");
  if (again) { ask(again.dataset.again); return; }
  const replayChip = e.target.closest("[data-replay]");
  if (replayChip) { ask(replayChip.dataset.replay, "replay"); return; }
  const scene = e.target.closest("[data-open-scene]");
  if (scene) { openScene(scene.dataset.openScene); return; }
  const ref = e.target.closest("[data-ref]");
  if (ref) { const [p, l] = refParts(ref.dataset.ref); showSource(p, l, l); return; }
  const day = e.target.closest("[data-day]");
  if (day) showSummary(day.dataset.day);
});
$("weekSummary").onclick = () => showSummary("week");
$("allKakao").onchange = renderWeek;
$("drawerClose").onclick = closeDrawer;
$("scrim").onclick = closeDrawer;
$("askForm").onsubmit = (e) => { e.preventDefault(); ask($("qInput").value.trim()); };
const route = () => { const view = location.hash.slice(1); show(VIEWS.includes(view) ? view : "1"); };
window.addEventListener("hashchange", route);
document.addEventListener("keydown", (e) => {
  if (e.target.tagName === "INPUT") return;
  if (e.key === "Escape") closeDrawer();
  if ("123568".includes(e.key) && e.key.length === 1) location.hash = e.key;
});

const getJson = async (url) => (await fetch(url)).json();
const INGEST_POLL_MS = 1500;
const INGEST_STEP_ICON = { done: icon("check"), fail: icon("alert"), wait: "" };

function ingestView(job) {
  const steps = (job.steps ?? []).map((st) => `<li class="home-ingest-step is-${st.state}"><span class="home-ingest-dot">${st.state === "run" ? '<i class="ds-spin"></i>' : INGEST_STEP_ICON[st.state] ?? ""}</span><span><b>${esc(st.label)}</b>${st.detail ? `<small>${esc(st.detail)}</small>` : ""}</span>${st.ms ? `<span class="ds-row-meta">${(st.ms / 1000).toFixed(1)}초</span>` : ""}</li>`).join("");
  const o = job.output;
  const done = o && job.state === "done" ? `<p class="home-ingest-done">${icon("check-circle")}새 기록 ${o.newEvents}건 · 색인 ${o.indexSeconds}초${o.foundInIndex ? " · 색인에서 찾음" : ""} <small>${esc(o.file ?? "")}</small></p>` : "";
  const err = job.error && !(job.steps ?? []).some((st) => st.detail === job.error) ? `<p class="home-ingest-err">${icon("alert")}${esc(job.error)}</p>` : "";
  return `${steps ? `<ol class="home-ingest-steps">${steps}</ol>` : ""}${done}${err}`;
}

async function pollIngest(id, out) {
  const job = await getJson(`/api/ingest/${id}`).catch(() => ({ error: "진행 상태를 읽지 못했습니다" }));
  out.innerHTML = ingestView(job);
  if (job.state === "done") return loadData();
  if (!["fail", "failed"].includes(job.state) && !job.error) setTimeout(() => pollIngest(id, out), INGEST_POLL_MS);
}

async function submitIngest(form) {
  const kind = form.dataset.ingest;
  const out = document.querySelector(`[data-ingest-out="${kind}"]`);
  const body = new FormData(form);
  body.set("kind", kind);
  out.hidden = false;
  if (!body.get("file")?.size) { out.innerHTML = ingestView({ error: "파일을 골라 주세요" }); return; }
  out.innerHTML = ingestView({ steps: [{ label: "올리는 중", state: "run" }] });
  const response = await fetch("/api/ingest", { method: "POST", body }).catch(() => null);
  const job = await response?.json().catch(() => null) ?? {};
  if (!response?.ok) { out.innerHTML = ingestView({ error: job.error ?? "올리지 못했습니다" }); return; }
  out.innerHTML = ingestView(job);
  pollIngest(job.id, out);
}

function fillIngestDefaults() {
  const today = state.overview?.today ?? "";
  document.querySelectorAll("[data-default-at]").forEach((el) => { if (!el.value && today) el.value = `${today}T12:00`; });
  document.querySelectorAll("[data-default-day]").forEach((el) => { if (!el.value && today) el.value = today; });
  document.querySelectorAll("[data-place-select]").forEach((el) => { el.innerHTML = cameraPlaces().map((p) => `<option>${esc(p)}</option>`).join(""); });
}

document.addEventListener("submit", (e) => {
  const form = e.target.closest("[data-ingest]");
  if (form) { e.preventDefault(); submitIngest(form); }
});
document.addEventListener("change", (e) => {
  const input = e.target.closest(".home-file");
  if (!input) return;
  const form = input.closest("[data-ingest]");
  const name = form?.querySelector("[data-file-name]");
  if (name && input.files[0]) name.textContent = input.files[0].name;
  if (form?.dataset.ingest === "kakao") submitIngest(form);
});

function visualSearchView(r) {
  const card = (x) => `<figure class="home-vs-card">${x.preview ? `<img loading="lazy" src="${x.preview}" alt="" onerror="this.remove()">` : ""}<figcaption><b>${x.rank}위 · ${esc(x.file)}</b><small>${x.range ? `구간 ${esc(x.range)}` : "그림"} · 점수 ${Math.round(x.score * 100)}</small></figcaption></figure>`;
  const source = r.at ? `저장된 실행 결과 · 스파크 GPU ${r.at.slice(5, 10)} ${r.at.slice(11, 16)} · ${r.seconds}초 — 지금 새로 찾은 것 아님` : `${esc(r.engine)} · ${r.seconds}초`;
  return `<p class="home-note">「${esc(r.query)}」 · ${source}</p><div class="home-vs-grid">${r.results.map(card).join("")}</div>`;
}

async function visualSearch(q) {
  const out = $("vsLive");
  out.hidden = false;
  out.innerHTML = '<p class="home-note"><i class="ds-spin"></i> 영상·그림 색인에서 찾는 중 — 한 번에 6초쯤</p>';
  const response = await fetch(`/api/visual-search?q=${encodeURIComponent(q)}`).catch(() => null);
  const body = await response?.json().catch(() => null) ?? {};
  const recorded = VISUAL_SEARCH_RECORDED.find((r) => r.query === q);
  if (response?.status === 403 && recorded) out.innerHTML = visualSearchView(recorded);
  else if (response?.status === 403) out.innerHTML = `<p class="home-note">이 서버에서는 영상을 새로 찾지 않습니다 — 저장된 실행 결과가 있는 질문:</p><div class="home-vs-saved">${VISUAL_SEARCH_RECORDED.map((r) => `<button class="ds-chip" type="button" data-vs="${esc(r.query)}">${esc(r.query)}</button>`).join("")}</div>`;
  else if (!response?.ok) out.innerHTML = `<p class="home-ingest-err">${icon("alert")}${esc(body.error ?? "찾지 못했습니다")}</p>`;
  else out.innerHTML = visualSearchView(body);
}

document.addEventListener("click", (e) => {
  const chip = e.target.closest("[data-vs]");
  if (!chip) return;
  document.querySelector("#vsForm [name=q]").value = chip.dataset.vs;
  visualSearch(chip.dataset.vs);
});
document.addEventListener("submit", (e) => {
  if (e.target.id !== "vsForm") return;
  e.preventDefault();
  const q = new FormData(e.target).get("q")?.trim();
  if (q) visualSearch(q);
});

async function loadData() {
  const [overview, signals, events] = await Promise.all([getJson("/api/overview"), getJson("/api/signals"), getJson("/api/events")]);
  await Promise.all(SCENE_FILES_FOR_THUMBS.map(async (path) => {
    const response = await fetch(`/api/source?path=${encodeURIComponent(path)}`);
    if (response.ok) state.sceneFileLines[path] = (await response.text()).split("\n");
  }));
  Object.assign(state, { overview, signals, events, scenes: events.filter((e) => e.kind === "scene" && stillIdOf(e)).map(toScene) });
  renderToday(); renderSignals(); renderWeek(); renderCams(); renderClips(); renderPublicVideo(); renderConnect(); fillIngestDefaults();
}

async function boot() {
  applyServiceName();
  route();
  renderChips();
  recordings = await getJson("/api/replays").catch(() => []);
  renderChips();
  await loadData();
}
boot();
