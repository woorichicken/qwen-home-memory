# 엄마, 아빠 괜찮아? (qwen-home-memory)

> 떨어져 사는 부모님 집의 하루를 묻는 AI — Qwen × AutoRAG

혼자 사시는 부모님 집의 **CCTV 장면 · 가족 카카오톡 · 통화 음성 · 진료·약 문서**를 한 색인으로 묶어,
「엄마 지난주에 약 제때 드셨어?」 같은 질문에 **출처(카톡 줄 · 문서 · 영상 시각)가 달린 답**을 주고,
하루·한 주 타임라인과 **평소와 다른 신호 → 집 개선안**을 보여 주는 서비스입니다.

Qwen AutoRAG 해커톤 2026 · 자유 아이디어 트랙.

## 해결할 문제

- 대상: 떨어져 사는 부모님을 챙기는 자녀(와 요양보호사).
- 부모님 소식은 카톡·전화·요양보호사 일지·병원 문서·집 카메라에 **흩어져** 있어서, 「약 바꾼 뒤로 밤에 비틀거리신다」 같은 **여러 출처를 이어야 보이는 신호**를 놓칩니다.
- 이 서비스는 출처를 한 색인에 넣고, 질문에는 근거 줄을 달아 답하고, 규칙으로 평소와 다른 신호를 짚어 **집을 어떻게 고칠지**(복도 센서등·손잡이·문턱 경사판…)까지 잇습니다.

## 화면

| 탭 | 하는 일 |
|---|---|
| 질문 | 질문 → 서비스가 **AutoRAG Agent(`autorag search`)를 호출** → 에이전트 진행 로그(검색·수정 과정)를 실시간으로 보여 주고, 먼저 찾은 답 → 보강된 최종 답 + 번호 인용 → 인용을 누르면 원문 줄이 열림 |
| 평소와 다른 신호 | 기록을 규칙으로 세어 신호 7종(**실제 영상에서 Qwen VL 이 본 넘어짐** · 밤길 비틀거림 · 낙상+직전 어지럼 · 어지럼 · 처방 변경 직후 · 저녁 약 늦음 · 외출 없음)과 근거 줄 · 집 개선안. 집 CCTV 근거는 AI 연출 그림을 Qwen VL 이 읽은 글이라 「집 CCTV(연출)」로 표시 |
| 한 주 타임라인 | 12-01~12-07 날짜별로 장면 · 통화 · 일지 · 문서 · 신호 근거 카톡. 날짜를 누르면 Qwen 이 그날을 요약(근거 줄 포함) |
| 영상 장면 기록 | 영상에서 뽑은 프레임과 Qwen VL 이 쓴 장면 글. 넘어짐으로 본 프레임은 ⚠ |

## 사용 모델과 용도

| 모델 | 용도 |
|---|---|
| Qwen `qwen3.8-flash` | AutoRAG Agent 의 답 모델 · 결정 모델(`jev.backend: sllm`) · 질문 분해 모델, 타임라인 요약, 평가 채점 |
| Qwen `text-embedding-v4` (1024차원) | AutoRAG(MinSync) 색인 임베딩 |
| Qwen `qwen3-vl-plus` | CCTV 프레임·집 CCTV 그림 → 「언제 · 어디 · 자세 · 손 · ⚠」 장면 글 (`describe-video.ts` · `describe-stills.ts` · `describe-clips.ts`) |
| Qwen `qwen3.8-omni-flash` | 가족 통화 음성(m4a) → 받아쓰기 글 (`scripts/transcribe-calls.ts`) |

## AutoRAG Agent 사용 위치

- **서비스 질문 답변**: `server.ts` 의 `askStream()` 이 `autorag --config .autorag/config.json search "<질문>" --json` 을 자식 프로세스로 실행하고, 에이전트가 내보내는 JSON 스트림(progress · preliminary · revision · 최종 answer/results)을 화면(질문 탭)으로 중계합니다.
- **색인**: `autorag --config .autorag/config.json lite refresh --full` 로 `corpus/` 전체(장면 글 · 카톡 · 통화 받아쓰기 · 문서)를 MinSync 하이브리드 색인.
- **설정**: `scripts/autorag-config.ts` 가 `.autorag/config.json` 을 만듭니다(모델·임베더를 모두 Qwen 으로, 웹 검색 끔, 키 값 없이 `apiKeyEnv: QWEN_API_KEY` 만).
- **어디서 도나**: 색인·검색·평가 엔진은 원격 리눅스 서버(DGX Spark, `AUTORAG_REMOTE=spark-ts`)에서 돌고, 화면 서버는 ssh 로 `autorag search` 스트림을 그대로 받아 화면에 흘립니다(질문은 명령줄이 아니라 표준입력으로 넘김, `scripts/remote/ar.sh`). `AUTORAG_REMOTE` 를 비우면 같은 코드가 로컬 `autorag` 를 부릅니다.
- **끊겼을 때**: 질문마다 원격 연결을 3초 안에 확인(30초 캐시)하고, 닿지 않으면 맥북 색인으로 바로 바꿉니다(화면 로그에 `engine: local (원격 엔진 연결 안 됨 → 맥북 색인)`). 성공한 답은 에이전트 로그째 `cache/answers/` 에 남아, 원격이 끊기면 같은 질문은 그 기록을 빠르게 다시 흘립니다(`engine: 캐시 · <시각> <엔진> 에서 미리 돌린 답`). `DEMO_CACHE=always|auto|off`, `/api/ask?mode=cache`.
- **다시 보기**: 질문 화면의 「다시 보기 — 실제 실행 기록」 칩은 스파크에서 실제로 돌린 `autorag search` 기록(12-10 14:36~14:37, 238·241·291초)을 진행 이벤트의 원래 시각째 약 25초로 줄여 재생합니다. 화면에 `engine: 다시 보기 · spark-ts <시각> 실행` · `기록 N초 / 원래 N초` 로 표시하고, 실시간 질문 경로는 그대로입니다(`/api/ask?mode=replay`, 목록 `/api/replays`).
- **새 기록 넣기**: `POST /api/ingest`(`kind=kakao|call|doc|frame`)가 받은 파일을 처리합니다 — 카톡 내보내기 txt 는 줄 나누기, 통화 음성은 `qwen3.8-omni-flash` 받아쓰기, 문서 사진·글자 없는 PDF 는 `qwen3-vl-plus` 로 옮겨 적기(글자 있는 PDF 는 `pdftotext`), 카메라 프레임은 `qwen3-vl-plus` 장면 글. 그 결과를 `corpus/` 에 쓰고 → 원격 동기화·`lite refresh --full`(`scripts/sync-spark.sh`) → `lite retrieve` 로 새 파일이 실제로 검색되는지까지 한 번에 돌리며, 단계별 진행은 `GET /api/ingest/:id` 입니다. 시연 서버는 색인을 지키려고 꺼 두고(`INGEST=1` 로 켬) **별도 스파크 폴더에서 실측**했습니다(12-10, 시험 입력도 합성): 카톡 4줄 → 색인 8초 · 통화 9초 음성 → 받아쓰기 5.6초 + 색인 7초 · 문서 사진 → VL 5.0초 + 색인 32초 · 글자 없는 PDF → VL 18.8초 + 색인 20초 · 글자 있는 PDF → `pdftotext` + 색인 5초 · 카메라 프레임 → VL 2.1초 + 색인 7초(기존 장면 파일에 한 줄을 더하므로 검색 결과에 새 장면 번호가 있어야 통과). 6건 모두 `lite retrieve` 가 새 기록을 찾았고, 화면 숫자(`/api/overview` 의 오늘 · 한 주 · 건수 · 카메라 · 마지막 색인 시각)는 하드코딩 없이 `corpus/` 에서 다시 계산됩니다.
- **영상 직접 검색(시험)**: `GET /api/visual-search?q=` 가 AutoRAG `native-multimodal:google/embeddinggemma-2` 색인(스파크 GPU)을 검색합니다 — 영상·그림 9개를 글로 바꾸지 않고 그 자체로 임베딩한 색인입니다. 실측: 「어르신이 넘어진 장면」 → AI Hub 낙상 클립 `0:50–1:20` 1위 · 6.0초. 점수는 순위를 0~1 로 맞춘 값이라 절대 신뢰도가 아닙니다. 시연 서버에서는 꺼져 있습니다(`VISUAL_SEARCH=1`). 이 GPU 색인은 이 저장소 스크립트가 아니라 별도 시험(스파크 `autorag-av-1210`)에서 만든 것이고, 서버는 `scripts/remote/vs.sh` 를 스파크에 손으로 올려 부릅니다(`sync-spark.sh` 는 보내지 않음).
- **평가**: `scripts/eval.ts` 가 20문항마다 `autorag lite retrieve`(검색 적중)와 `autorag search`(답)를 호출.

## 흐름

```
CCTV 영상 ──ffmpeg 프레임(768px)──▶ qwen3-vl-plus ──▶ corpus/scenes/*.md ─┐
통화 m4a  ──────────────────────▶ qwen3.8-omni-flash ▶ corpus/calls/*.md ─┤
가족 카톡 내보내기 txt ─────────────────────────────▶ corpus/kakao/ ─────┼─▶ AutoRAG 색인(text-embedding-v4)
진료·처방·방문일지 ─────────────────────────────────▶ corpus/docs/ ──────┘          │
                                                                                   ▼
          화면: 질문 ─▶ server.ts ─▶ autorag search(qwen3.8-flash) ─▶ 출처 달린 답 · 에이전트 로그
                타임라인·신호 ◀─ server/sources.ts(원문 파싱) · server/signals.ts(규칙) · Qwen 요약
```

## 데이터 — 무엇이 진짜고 무엇이 미리 만든 것인가

| 데이터 | 성격 |
|---|---|
| 카톡 · 통화 대본/음성 · 진료·처방·방문일지 (`corpus/kakao`·`corpus/docs`·`data/calls`) | **가상 데모 자료** — 인물·기관(가상내과의원 A 등)은 모두 지어낸 것. 음성은 macOS `say` 합성 |
| 통화 받아쓰기 `corpus/calls/*.md` | 위 음성을 Qwen omni 로 받아쓴 결과(**미리 생성한 데이터**, 스크립트로 다시 만들 수 있음) |
| 장면 글 `corpus/scenes/aihub167-fall.md` | 실제 영상 프레임을 Qwen VL 이 쓴 결과(**미리 생성한 데이터**). 영상: 한국지능정보사회진흥원 **AI Hub 「시니어 이상행동 영상」(dataSetSn=167)** 샘플(공용 실내 낙상 연출). **원본 영상·프레임은 저장소에 넣지 않음**(`media/` 는 `.gitignore`) |
| 집 CCTV 그림·영상 `data/stills/` · `data/clips/` | 시나리오 장면 C1~C8 을 **AI 로 만든 연출 그림**(시각 띠·「AI 생성 연출」 표시)과 연출 영상 C1~C3. 실제 촬영이 아니다 |
| 집 CCTV 장면 글 `corpus/scenes/home-cctv.md` · `home-cctv-video.md` | Qwen `qwen3-vl-plus` 가 그림 한 장 · 영상 2초마다 프레임을 **보고 쓴 글**(미리 생성). 날짜·시각·장소는 카메라 기록(장면표)에서 붙였다 |
| 화면 ⑧ 기록 연결 · 첫 진입(로그인·가족 초대·어머니 동의) · 카메라 추가 · 「이 신호 알림 받기」 | **동작 없는 설계 화면**. 실제 계정·기기 연결, 로그인, 동의 저장, 알림은 없다. 「연결됨」은 위 가상 자료를 넣어 둔 상태를 뜻한다 |
| 캐릭터 `public/assets/capybara/` | 캐릭터: Qwen 공개 모델 카드(Hugging Face)의 카피바라 그림 |
| `eval/questions.md` | 평가 20문항(색인 대상 아님) |

영상 판정(167 낙상): 프레임 53장(10초 간격 + 250~275초 1초 간격) → `lite retrieve "어르신이 넘어진 장면"` 1위가 장면 글 04:25~04:33 구간이고, Qwen VL 이 04:30(270초)을 ⚠ 넘어짐으로 적었습니다. 눈으로 본 실제 넘어짐도 269~270초입니다(라벨 7801~7860프레임 ≈ 260~262초와는 약 9초 차이).

## 평가

<!-- eval:start -->
**정답률(가상 데이터 20문항 `eval/questions.md`, 12-10 14:30 스파크 엔진): 답 맞음 15/20(부분 4 · 틀림 1) · 검색 줄 적중 13/20(파일 단위 18/20) · 답 시간 중앙값 145초.**

- 답: `autorag search` 의 최종 답을 Qwen `qwen3.8-flash` 가 정답 문장과 대조해 맞음/부분/틀림으로 채점(LLM 판정 — 사람 확인 전 참고값).
- 검색: 정답 근거 줄이 `autorag lite retrieve --top-k 5` 조각의 줄 범위(±1) 안에 들면 적중(통화는 파일 단위).
- 틀린 것: Q7 「밤에 휘청한 게 몇 번?」 → 3번이 정답인데 1번으로 답함(장면 글 C3·C4 가 「벽을 짚고 걷는 중」이라 「휘청」으로 세지 않음). 부분 Q13 은 Qwen VL 이 어두운 거실 그림(C8)을 「조명 켜짐」으로 읽은 탓.
- 문항별 결과: `eval/results.md`(이 측정 뒤 C7 영상 프레임 글이 색인에 더해졌다)
<!-- eval:end -->

## 실행 방법

필요: macOS · [Bun](https://bun.sh) · ffmpeg · `bun install -g @autorag/librarian`(2.17.2) · Qwen API 키

```bash
# 키는 저장소 밖에 둔다. .env(chmod 600, .gitignore) 또는 환경변수로 넘긴다. Bun 은 .env 를 스스로 읽는다
printf 'QWEN_API_KEY=...\nQWEN_BASE_URL=...\n' > .env && chmod 600 .env   # Base URL 은 OpenAI 호환(끝이 /v1)
source scripts/keys.zsh            # autorag CLI 를 직접 부를 때 셸에 올림(.env 가 없으면 1Password 에서 한 번 읽어 만든다)

bun scripts/transcribe-calls.ts    # 통화 음성 → 받아쓰기 글 (Qwen omni)
bun scripts/extract-frames.ts      # media/ 의 영상 → 프레임 (ffmpeg)
bun scripts/describe-video.ts      # 프레임 → 장면 글 (Qwen VL)
bun scripts/describe-stills.ts     # 집 CCTV 연출 그림 C1~C8 → Qwen VL 장면 글
bun scripts/describe-clips.ts      # 집 CCTV 연출 영상 → 2초마다 프레임 → Qwen VL 장면 글
bun scripts/staged-scenes.ts       # 그림이 없는 장면만 시나리오 글로 채움(지금은 0개)
bun scripts/autorag-config.ts      # .autorag/config.json 생성
autorag --config .autorag/config.json lite refresh --full   # 색인(로컬)
bun server.ts                      # http://localhost:4310
# 피드백: http://localhost:4310/?feedback  (주소에 ?feedback 이 있을 때만 feedback-kit 위젯을 불러온다 · .env 에 DP_FEEDBACK_URL·DP_FEEDBACK_KEY · 위젯 다시 묶기 pnpm install && pnpm build:feedback)

# 엔진을 원격 서버에서 돌릴 때(이번 시연): 코퍼스·설정 동기화 + 원격 색인, 키는 처음 한 번 ssh 표준입력으로
SYNC_KEY=1 ./scripts/sync-spark.sh
AUTORAG_REMOTE=spark-ts bun server.ts
AUTORAG_REMOTE=spark-ts EVAL_CONCURRENCY=4 bun scripts/eval.ts   # 평가 20문항 → eval/results.md

# 화면 서버도 스파크에서(엔진과 같은 기계 · tailscale IP 에만 바인딩 · PID 는 스파크 .server.pid)
WITH_DATA=1 ./scripts/remote/deploy.sh   # 처음 한 번: 그림·영상 프레임·통화 음성·다시 보기 기록까지. 이후 화면만 바꿀 땐 ./scripts/remote/deploy.sh

# 새 기록 넣기 · 영상 직접 검색을 켤 때(시연 색인과 다른 원격 폴더를 쓴다)
INGEST=1 VISUAL_SEARCH=1 AUTORAG_REMOTE=spark-ts AUTORAG_REMOTE_ROOT=<시험 폴더> PORT=4313 bun server.ts
curl -F kind=call -F at=2026-12-08T19:30 -F file=@call.m4a localhost:4313/api/ingest   # → {id} · GET /api/ingest/<id>
```

## 다음 단계

- 신호가 뜨면 가족 단톡·문자로 **알림 보내기**(오늘 범위 밖 — 백로그).
- 집 CCTV 실제 영상을 같은 파이프라인(프레임 → Qwen VL → 색인)에 실시간으로 넣기 — 지금은 AI 연출 그림·영상.
- 카카오톡 실제 연동(AutoRAG kakao 데이터소스) — 사용자 동의 흐름을 먼저 설계.
- 신호 규칙의 기준선을 「지난 4주 평균」으로 학습.

## 한계

- 답 한 번에 약 2~3분 걸립니다(AutoRAG 에이전트가 찾고 → 먼저 답하고 → 스스로 고칩니다). 화면은 먼저 찾은 답을 바로 보여 줍니다.
- 신호는 규칙(키워드·시각·횟수) 기반입니다. 의료 판단이 아니며, 실제 사용 전 보호자·의료진 확인이 필요합니다.
