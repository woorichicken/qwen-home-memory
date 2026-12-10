export type VideoSource = {
  id: string;
  file: string;
  place: string;
  credit: string;
  everySeconds: number;
  denseWindows: Array<{ from: number; to: number; everySeconds: number }>;
};

export const VIDEOS: VideoSource[] = [
  {
    id: "aihub167-fall",
    file: "media/FD_In_H11H22H31_0001_20201016_20.mp4",
    place: "실내 공용 공간(복지관 카페형) 고정 CCTV",
    credit: "한국지능정보사회진흥원 AI Hub 「시니어 이상행동 영상」(dataSetSn=167) 샘플 — 원본 영상·프레임은 저장소에 넣지 않음",
    everySeconds: 10,
    denseWindows: [{ from: 250, to: 275, everySeconds: 1 }],
  },
];

export const FRAME_DIR = "media/frames";
export const FRAME_LONG_EDGE = 768;

export function frameSeconds(video: VideoSource, durationSeconds: number): number[] {
  const seconds = new Set<number>();
  for (let t = 0; t <= durationSeconds - 1; t += video.everySeconds) seconds.add(t);
  for (const window of video.denseWindows) {
    for (let t = window.from; t <= Math.min(window.to, durationSeconds - 1); t += window.everySeconds) seconds.add(t);
  }
  return [...seconds].sort((a, b) => a - b);
}

export function formatOffset(totalSeconds: number): string {
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = Math.floor(totalSeconds % 60);
  return `${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`;
}

export function framePath(videoId: string, second: number): string {
  return `${FRAME_DIR}/${videoId}/${String(second).padStart(4, "0")}.jpg`;
}
