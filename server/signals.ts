import type { HomeEvent } from "./sources";

export type Severity = "red" | "orange" | "yellow";

export type Signal = {
  id: string;
  severity: Severity;
  title: string;
  usual: string;
  thisWeek: string;
  evidence: HomeEvent[];
  homeFixes: string[];
};

const NIGHT_START_HOUR = 22;
const NIGHT_END_HOUR = 6;
const NIGHT_STAGGER_THRESHOLD = 2;
const LATE_EVENING_MED_HOUR = 20;
const COMPOSITE_WINDOW_DAYS = 2;
const MOTHER = "엄마";

const STAGGER = /휘청|주저앉|멈춰|벽을|비틀|벽[^.]{0,12}짚/;
const FALL = /주저앉|넘어|낙상|쓰러/;
const DIZZY = /어지럽|어지러|핑 돈|핑 돌/;
const EVENING_MED = /저녁\s?약/;
const OUTING_YES = /다녀오|다녀왔|갔다왔|산책[^.·]*\d+분|외출 다시|현관문을 열고 나간/;
const OUTING_NO = /거부|안 하|안 가|안 나간|안나간|못 ?간/;
const PRESCRIPTION = /처방/;
const VL_FALL_MARK = "⚠";

const hourOf = (event: HomeEvent) => Number(event.at.slice(11, 13));
const isNight = (event: HomeEvent) => hourOf(event) >= NIGHT_START_HOUR || hourOf(event) < NIGHT_END_HOUR;
const dayDiff = (a: string, b: string) => Math.round((Date.parse(a) - Date.parse(b)) / 86_400_000);

function uniqueByRef(events: HomeEvent[]): HomeEvent[] {
  return [...new Map(events.map((e) => [e.ref, e])).values()];
}

function weekDays(events: HomeEvent[]): string[] {
  const days = [...new Set(events.filter((e) => e.kind === "kakao").map((e) => e.day))];
  return days.sort();
}

export function detectSignals(events: HomeEvent[]): Signal[] {
  const signals: Signal[] = [];

  const nightStaggers = events.filter((e) => e.kind === "scene" && isNight(e) && STAGGER.test(e.text));
  if (nightStaggers.length >= NIGHT_STAGGER_THRESHOLD) {
    signals.push({
      id: "night-stagger",
      severity: "orange",
      title: `밤 화장실 길 비틀거림 ${nightStaggers.length}회`,
      usual: "밤에 휘청임 없음",
      thisWeek: nightStaggers.map((e) => e.at.replace("T", " ")).join(" · "),
      evidence: nightStaggers,
      homeFixes: ["안방~욕실 복도 발밑 센서등", "복도 벽 안전 손잡이"],
    });
  }

  const isVlFallScene = (e: HomeEvent) => e.kind === "scene" && e.text.includes(VL_FALL_MARK) && FALL.test(e.text);
  const falls = events.filter((e) => isVlFallScene(e) || (((e.kind === "kakao" && e.who === MOTHER) || e.kind === "visit") && FALL.test(e.text)));
  const dizzy = events.filter((e) => ((e.kind === "kakao" && e.who === MOTHER) || e.kind === "visit") && DIZZY.test(e.text));
  const fallScenes = falls.filter((e) => e.kind === "scene");
  const dizzyBeforeFall = dizzy.filter((d) => fallScenes.some((f) => {
    const gap = dayDiff(f.day, d.day);
    return gap >= 0 && gap <= COMPOSITE_WINDOW_DAYS;
  }));

  if (fallScenes.length > 0) {
    signals.push({
      id: "fall",
      severity: "red",
      title: dizzyBeforeFall.length > 0 ? "낙상(집 CCTV·카톡·일지) + 직전 어지럼 호소" : "낙상(집 CCTV)",
      usual: "주저앉거나 넘어진 기록 없음",
      thisWeek: fallScenes.map((e) => `${e.at.replace("T", " ")} ${e.who}`).join(" · "),
      evidence: uniqueByRef([...fallScenes, ...falls.filter((e) => e.kind !== "scene"), ...dizzyBeforeFall]),
      homeFixes: ["욕실 문턱 없애기 또는 경사판", "욕실 앞 미끄럼 방지 매트", "욕실 문 옆 손잡이"],
    });
  }

  if (dizzy.length > 0) {
    signals.push({
      id: "dizzy",
      severity: "orange",
      title: "「어지럽다」 호소",
      usual: "어지럼 호소 없음",
      thisWeek: [...new Set(dizzy.map((e) => e.day))].join(" · "),
      evidence: dizzy,
      homeFixes: ["침대 옆 기립 손잡이", "침대 옆 「30초 앉았다 일어나기」 안내문"],
    });
  }

  const prescriptions = events.filter((e) => e.kind === "doc" && PRESCRIPTION.test(e.text));
  if (prescriptions.length >= 2) {
    const latest = prescriptions.at(-1)!;
    const firstSignalDay = [...nightStaggers, ...dizzy].map((e) => e.day).sort()[0];
    signals.push({
      id: "prescription-change",
      severity: "yellow",
      title: "혈압약 처방 변경 직후 신호 시작",
      usual: `처방 ${prescriptions[0].day} 그대로`,
      thisWeek: `${latest.day} 처방 변경${firstSignalDay ? ` → ${firstSignalDay} 부터 비틀거림·어지럼` : ""}`,
      evidence: prescriptions,
      homeFixes: ["(집보다 진료) 재진 때 어지럼·밤 소변·주저앉음을 의사에게 전달"],
    });
  }

  const lateMeds = events.filter((e) => e.kind === "kakao" && e.who === MOTHER && EVENING_MED.test(e.text) && hourOf(e) >= LATE_EVENING_MED_HOUR);
  if (lateMeds.length > 0) {
    signals.push({
      id: "late-evening-med",
      severity: "yellow",
      title: "저녁 약 늦게 복용",
      usual: "18:00~18:30",
      thisWeek: lateMeds.map((e) => e.at.replace("T", " ")).join(" · "),
      evidence: lateMeds,
      homeFixes: ["식탁 약통 옆 저녁 6시 30분 알림(스피커·시계)"],
    });
  }

  const wentOut = (text: string) => text.split(/[.·,]/).some((part) => OUTING_YES.test(part) && !OUTING_NO.test(part));
  const outingEvidence = (day: string) => events.filter((e) => e.day === day && wentOut(e.text));
  const homeboundDays = weekDays(events).filter((day) => outingEvidence(day).length === 0);
  if (homeboundDays.length >= 2) {
    signals.push({
      id: "homebound",
      severity: "orange",
      title: `외출 없음 ${homeboundDays.length}일`,
      usual: "매일 경로당·산책",
      thisWeek: homeboundDays.join(" · "),
      evidence: events.filter((e) => homeboundDays.includes(e.day) && (e.kind === "visit" || OUTING_NO.test(e.text))),
      homeFixes: ["현관에 앉아서 신발 신는 의자 + 현관 손잡이", "요양보호사 동행 산책"],
    });
  }

  const isHomeClip = (e: HomeEvent) => e.ref.includes("home-cctv-video.md");
  const videoFalls = events.filter((e) => e.kind === "video" && e.text.includes(VL_FALL_MARK));
  const publicVideoFalls = videoFalls.filter((e) => !isHomeClip(e));
  const homeVideoFalls = videoFalls.filter((e) => isHomeClip(e) && FALL.test(e.text));
  if (publicVideoFalls.length > 0) {
    signals.unshift({
      id: "video-fall",
      severity: "red",
      title: "공개 영상(AI Hub)에서 넘어짐 감지 (Qwen VL)",
      usual: "앉아 있거나 걷는 장면",
      thisWeek: `${publicVideoFalls[0].label} 부터 ${publicVideoFalls.length}프레임`,
      evidence: publicVideoFalls,
      homeFixes: ["넘어짐 프레임이 나오면 가족에게 바로 알림(백로그)", "자주 다니는 길 바닥에 미끄럼 방지 매트"],
    });
  }
  if (homeVideoFalls.length > 0) {
    const first = homeVideoFalls[0];
    signals.unshift({
      id: "home-video-fall",
      severity: "red",
      title: "집 CCTV 영상에서 주저앉음 감지 (Qwen VL)",
      usual: "밤에 화장실을 다녀와 바로 방으로 들어감",
      thisWeek: `${first.day.slice(5)} ${first.at.slice(11, 16)} ${first.label} 부터 ${homeVideoFalls.length}프레임`,
      evidence: homeVideoFalls,
      homeFixes: ["욕실 앞 바닥에 손잡이·미끄럼 방지 매트", "밤에 움직임 감지 센서등", "주저앉은 프레임이 나오면 가족에게 바로 알림(백로그)"],
    });
  }

  return signals;
}
