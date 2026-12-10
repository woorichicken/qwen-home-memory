# CCTV 연결 — 공개 API·표준 조사와 RTSP 실측 (2026-12-10)

우리 서비스가 카메라에서 받는 것은 **정지 프레임 한 장**이다. 그 프레임을 Qwen VL 이 장면 글로 쓰고(`/api/ingest` kind=frame), 그 글을 AutoRAG 가 색인한다. 그래서 「프레임 한 장을 프로그램으로 받을 수 있나」가 연결 가능 여부를 가른다.

- 조사 범위: 공식 문서(표준 단체·제조사·플랫폼 도메인)만 읽었다. 블로그·포럼은 근거로 쓰지 않았다. 어떤 카메라·IP 에도 접속하지 않았다.
- 판정: **공식 API 있음**(클라우드나 기기의 문서화된 API) · **로컬 RTSP 만**(같은 망에서 RTSP/ONVIF 로 스트림만) · **없음**(공식 문서에서 연동 경로를 못 찾음 — 「없다」가 아니라 「못 찾았다」)

## 1. 표 — 20행

| 분류 | 대상 | 판정 | 방식 · 무엇으로 프레임/클립을 받나 | 인증 | 한국 판매 | 출처(공식) |
|---|---|---|---|---|---|---|
| 표준 | RTSP (RFC 2326 → RFC 7826) | 표준 | DESCRIBE/SETUP/PLAY 로 스트림 수신. 정지 프레임 명령은 없어 디코드 후 1장 캡처(우리 실측: ffmpeg `-frames:v 1`) | 확인 못 함 | 해당 없음 | [RFC 7826](https://www.rfc-editor.org/rfc/rfc7826) |
| 표준 | ONVIF Profile S | 표준 | Media 서비스 `GetStreamUri`(RTSP 주소) · `GetSnapshotUri`(HTTP GET → JPEG). Profile S 는 폐기 진행 중(적합성 제출 마감 2027-03-31) | 기기 계정 | 해당 없음 | [Profile S](https://www.onvif.org/profiles/profile-s/) · [Media 명세](https://www.onvif.org/specs/srv/media/ONVIF-Media-Service-Spec.pdf) |
| 표준 | ONVIF Profile T | 표준 | Media2 `GetStreamUri` · `GetSnapshotUri`. H.264/H.265·HTTPS 스트리밍 | 기기 계정 | 해당 없음 | [Profile T](https://www.onvif.org/profiles/profile-t/) · [Media2 명세](https://www.onvif.org/specs/srv/media/ONVIF-Media2-Service-Spec.pdf) |
| 제조사 | Hikvision ISAPI | 공식 API 있음(기기 로컬) | RTSP `rtsp://<host>/ISAPI/Streaming/channels/101`(채널×100+스트림) · 스냅샷 `/ISAPI/Streaming/channels/1/picture` (PDF 요약 기준, 원문 미열람) | 기기 계정 | 한국어 사이트 있음, 판매는 확인 못 함 | [RTSP](http://enpinfo.hikvision.com/unzip/20201110210551_77443_doc/GUID-515FF2B5-5E01-4F03-8B81-4CA5BD621965.html) · [3rd Party Integration](https://www.hikvision.com/content/dam/hikvision/vn/webinar/Thang3_Hikvision_Tich_Hop_He_Thong_Overview-of-3rd-Party-Integration.pdf) |
| 제조사 | Dahua | 공식 API 있음(사양 표기) | 사양에 「ONVIF Profile S/G/T · CGI · SDK」. `snapshot.cgi` 공식 문서는 못 찾음 → ONVIF 경로로 붙인다 | 확인 못 함 | 예(한국 법인) | [NVR 사양](https://www.dahuatech.com/products/network-products/network-recorders/wizmind-series/nvr5-xi/nvr5832h-xi) · [한국 사이트](https://www.dahuasecurity.com/kr/support/DownloadCenter) |
| 제조사 | TP-Link Tapo | 로컬 RTSP 만(+ONVIF) | `rtsp://<IP>:554/stream1`(고화질) · `stream2`(저화질), ONVIF 포트 2020. 배터리 모델은 대체로 불가 | Tapo 앱에서 만든 「카메라 계정」 | 예 | [Tapo KR FAQ](https://www.tapo.com/kr/faq/724/) · [FAQ 2680](https://www.tp-link.com/us/support/faq/2680/) |
| 제조사 | Google Nest (SDM API) | 공식 API 있음(클라우드, 제약 큼) | `GenerateWebRtcStream`(신형) · `GenerateRtspStream`(레거시만), 세션 5분 · `CameraEventImage.GenerateImage`(이벤트 후 30초 안) | Partner Connections 에서 기기별 권한 · Device Access 등록 US$5 | 확인 못 함 | [Live Stream](https://developers.google.com/nest/device-access/traits/device/camera-live-stream) · [Event Image](https://developers.google.com/nest/device-access/traits/device/camera-event-image) · [지원 기기](https://developers.google.com/nest/device-access/supported-devices) |
| 제조사 | Ring | 공식 API 있음(파트너 승인제) | developer.ring.com: 라이브 영상(WebRTC WHEP · RTSP) · 모션/초인종 웹훅. 스냅샷 언급 없음 | 사용자 승인 → Bearer 토큰, 개발자 인증 필요 | 확인 못 함 | [Ring Developer](https://developer.ring.com/) · [타사 앱 데이터](https://ring.com/support/articles/2be4d/Understanding-how-third-party-developer-apps-use-your-data) |
| 제조사 | Arlo | 없음 | RTSP·ONVIF·API 공식 문서 못 찾음 | — | 확인 못 함 | 공식 문서 못 찾음 |
| 제조사 | Wyze | 로컬 RTSP 만(별도 펌웨어, 유지 약속 없음) | Cam v2/v3/Pan 전용 RTSP 펌웨어. 개발자 API 키 발급은 있으나 프레임 엔드포인트 문서는 못 찾음 | API Key ID + Key | 확인 못 함 | [Wyze Cam RTSP](https://support.wyze.com/hc/en-us/articles/360026245231-Wyze-Cam-RTSP) · [API Key](https://support.wyze.com/hc/en-us/articles/16129834216731-Creating-an-API-Key) |
| 제조사 | Xiaomi (Mi Home 카메라) | 없음 | C300 공식 FAQ: ONVIF·RTSP 미지원(검색 요약, 원문 403). 앱·PC 클라이언트만 | — | 예(mi.com/kr) | [C300 FAQ](https://www.mi.com/global/support/faq/details/KA-515565/) · [mi.com/kr](https://www.mi.com/kr/product-list/home-security/security-cameras/) |
| 제조사 | Eufy | 로컬 RTSP 만(모델 한정) | 앱 NAS(RTSP) 설정 → 카메라별 RTSP 주소. 이벤트 모드면 이벤트 중에만 열림 | Basic/Digest, 랜덤 계정 | 확인 못 함 | [RTSP/NAS 설정](https://service.eufy.com/article-description/Device-NAS-RTSP-Configuration-Guide) |
| 제조사 | Reolink | 공식 API 있음(기기 로컬) | 스냅샷 `http://<ip>/cgi-bin/api.cgi?cmd=Snap&channel=0` · RTSP `rtsp://<user>:<pw>@<ip>:554/Preview_<채널>_<main|sub>` | URL 계정 | KR 스토어 경로 있음, 배송은 확인 못 함 | [Snap](https://support.reolink.com/articles/360007011233-How-to-Capture-Live-JPEG-Image-of-Reolink-Cameras-via-Web-Browsers/) · [RTSP](https://support.reolink.com/articles/900000630706-Introduction-to-RTSP/) |
| 국내 | ipTIME 홈캠 | 로컬 RTSP 만 | 앱 「하드디스크 녹화기(RTSP)」 켜기 → `rtsp://admin:<RTSP비번>@<IP>:554/onvif1`. C300E·C400G·C500G·C400GS·C500GS·C500-Outdoor | admin + RTSP 전용 비번 | 예 | [FAQ 26651](https://iptime.com/support/faq/26651) |
| 국내 | 이지피스(EZ-PEACE) 홈캠 | 없음 | 공식 매뉴얼에서 RTSP/API 언급 못 찾음(사이트 robots 판정 실패로 열지 않음) | — | 확인 못 함 | 공식 문서 못 찾음 |
| 국내 | LG U+ 맘카·홈CCTV | 없음 | 전용 앱 중심, RTSP/개발자 API 언급 없음 | — | 예 | [맘카](https://www.lguplus.com/smart-home/device/IOT1000014) |
| 국내 | KT 기가 IoT 홈캠 | 없음 | 앱 모니터링 + 텔레캅 출동. 프로토콜·API 언급 없음 | — | 예 | [KT 홈캠](https://shop.kt.com/iot/prodGigaIotHomecam.do) |
| 국내 | ADT캡스 홈캠(SK쉴더스, 「SKT 계열」) | 없음 | 앱 시청 중심. RTSP/ONVIF 언급 없음 | — | 예 | [캡스홈 CCTV](https://www.skshieldus.com/kor/service/home/capshome/adt-caps-home-cctv.do) |
| 플랫폼 | Samsung SmartThings | 공식 API 있음(명령 상세 확인 못 함) | 카메라 capability(Image Capture · Video Stream · WebRTC) 이름 확인. 상태 `GET /v1/devices/{id}/components/{c}/capabilities/{cap}/status` | 문서 확인 못 함 | 확인 못 함 | [Device Handler Types](https://developer.smartthings.com/docs/devices/cloud-connected/device-handler-types) |
| 플랫폼 | Home Assistant | 공식 API 있음(통합 허브) | REST `GET /api/camera_proxy/<entity_id>`(JPEG 1장) · `camera.snapshot`. 입력은 generic camera(스냅샷 URL + RTSP) · ONVIF 통합 | REST 는 Authorization 헤더 토큰 · generic 은 basic/digest | 해당 없음(소프트웨어) | [camera](https://www.home-assistant.io/integrations/camera/) · [REST API](https://developers.home-assistant.io/docs/api/rest/) · [ONVIF](https://www.home-assistant.io/integrations/onvif/) |

원문을 직접 못 읽고 공식 도메인의 검색 요약에 기댄 칸: ONVIF `GetStreamUri`·`GetSnapshotUri` 정의 위치 · Hikvision 스냅샷 경로 · Wyze v3 펌웨어 · Xiaomi C300(403).

판정 합계: 표준 3 · 공식 API 있음 7(Hikvision · Dahua · Nest · Ring · Reolink · SmartThings · Home Assistant) · 로컬 RTSP 만 4(Tapo · Wyze · Eufy · ipTIME) · 없음 6(Xiaomi 는 공식 FAQ 가 미지원이라 답함 · Arlo · 이지피스 · LG U+ · KT · ADT캡스 는 공식 문서에서 못 찾음).

**가장 넓게 붙는 길** — ① RTSP 주소 하나(Tapo·ipTIME·Reolink·Hikvision·Eufy·Dahua 가 모두 낸다)에서 1장 캡처, ② ONVIF 카메라는 `GetSnapshotUri` 로 JPEG 직접, ③ 여러 제조사를 한 번에 모으려면 Home Assistant `/api/camera_proxy`. 국내 통신사 홈캠 3종(LG U+·KT·ADT캡스)과 Xiaomi 는 공식 경로가 없어 지금은 붙일 수 없다.

## 2. 실측 — 직접 띄운 RTSP → 프레임 → ingest → 색인

남의 카메라에는 접속하지 않았다. 맥에서 mediamtx v1.22.1 을 `127.0.0.1:8554` 에만 띄우고, 우리 합성 영상 `data/clips/C7.mp4`(욕실 앞 주저앉음, 1344×756 · 10초)를 반복 송출했다. 그 RTSP 를 카메라처럼 읽어 맥 4313(시험 서버, `INGEST=1`, 색인은 스파크 `qhm-ingest-test`)에 넣었다.

| 단계 | 명령/요청 | 실측 |
|---|---|---|
| RTSP 송출(원본 그대로 `-c copy`) | `ffmpeg -re -stream_loop -1 -i C7.mp4 -c copy -f rtsp rtsp://127.0.0.1:8554/cam-bath` | 송출 OK. 단 C7 은 키프레임이 0초 하나뿐이라 |
| 1장 캡처(원본 GOP) | `ffmpeg -rtsp_transport tcp -i rtsp://… -frames:v 1 snap.jpg` | **10.16 · 9.98 · 9.98초** — 다음 키프레임까지 기다림 |
| RTSP 송출(키프레임 2초, 실제 카메라와 비슷) | `-c:v libx264 -g 48` | 송출 OK |
| 1장 캡처(GOP 2초) | 같은 명령 | **1.10 · 1.20 · 1.99초**, exit 0, 1344×756 JPEG 51KB |
| ingest (jpg) | `POST /api/ingest kind=frame at=2026-12-09T02:15 place=욕실 앞 RTSP` | 작업 3c5cc36e done — VL 2.8초 · corpus 쓰기 · 스파크 색인 5.8초(6초) · retrieve 2.4초 |
| 색인에서 찾기 | 작업의 verify 단계(lite retrieve) | `foundInIndex: true` — 「어르신이 잠옷을 입고 화장실 문을 열」 → `corpus/scenes/home-cctv.md` |
| 새 장면 글 | `home-cctv.md` 에 붙은 줄 | `2026-12-09(수) 02:15 · 욕실 앞 RTSP CCTV · 장면 C13 — 어르신이 잠옷을 입고 화장실 문을 열며 서 있음. 오른손으로 문 손잡이를 짚고 있으며, 조명은 켜져 있음.` |

| 없는 경로 | `rtsp://127.0.0.1:8554/nope` | exit 8 · 0.03초 · `DESCRIBE failed: 404 (Not Found)` |
| 닫힌 포트 | `rtsp://127.0.0.1:8555/cam` | exit 195(-61) · 0.03초 · `Connection refused` |
| 카메라 2대 동시 | `cam-bath`(C7) · `cam-kitchen`(C3) 동시 캡처 | 둘 다 같은 초(16:57:49)에 1장씩 받음(36KB · 44KB) |

RTSP 주소 하나에서 색인·검색까지 **약 13초**(캡처 1.1 + VL 2.8 + 색인 5.8 + 확인 2.4 + 큐). 캡처는 카메라 GOP 에 묶인다 — 키프레임 간격이 긴 카메라는 캡처가 그만큼 늦다. 오류는 0.03초 안에 종료코드로 갈린다(404=8 · 연결 거부=195). 스트림이 열린 뒤 프레임이 안 오는 경우는 시험하지 않았다 — 권고: `-timeout` 과 호출 쪽 시간 제한을 둘 다 둔다.

시험이 끝난 뒤 mediamtx·송출 ffmpeg 는 PID 로 내렸고 8554 는 닫힘을 확인했다.

ONVIF 기기 찾기(WS-Discovery)는 시도하지 않았다(시뮬레이터 없음).

같은 RTSP 에서 뽑은 다른 프레임도 넣었다: PNG 804c5285 는 「⚠ 주저앉음」 장면 C14 를 썼으나 처음엔 verify 실패 → 빌드 c7c0918(검증 질의를 장면 표지로) 뒤 PNG f3018995 done · 찾음. f3018995 는 「서 있음」 프레임이라 낙상 글의 찾기는 따로 확인했다: 파일에서 뽑은 C7 +5초 프레임(`ffmpeg -ss 5 -i data/clips/C7.mp4 -frames:v 1`, RTSP 아님)을 PNG 로 넣은 ffc221bd 가 장면 C17 「⚠ 주저앉음 …」 · 색인 9초 · `foundInIndex: true`. 빌드 재시험 f8caa95c 도 done.

## 3. 다음 단계 제안 — `/api/cameras/rtsp-test` (빌드 결정 12-10 16:55: 오늘은 안 만든다 — 사설망 제한·비번 가림·시간 제한을 시험까지 끝낼 시간이 없음)

- 받는 것: `{ url: "rtsp://…", place: "욕실 앞" }` (POST JSON). 비밀번호가 든 URL 은 서버 로그·응답에 남기지 않는다(`redact`).
- 하는 일: `ffmpeg -nostdin -rtsp_transport tcp -i <url> -frames:v 1 -f image2 -` 로 JPEG 1장 → 지금의 `startIngest("frame", …)` 에 그대로 넘긴다. 시간 제한 15초(GOP 10초 카메라도 받게).
- 돌려주는 것: `{ ok, captureMs, width, height, jobId }` — 이후 진행은 지금처럼 `/api/ingest/:id` 로 본다.
- 막을 것: `rtsp://`·`rtsps://` 만 받는다. 사설망·tailscale 대역만 허용하거나 시연에서는 꺼 둔다(남의 카메라를 우리 서버가 대신 여는 통로가 되면 안 된다).
- 화면 c1~c4(카메라 추가)의 「주소 시험」 단추가 이 경로를 부르면, 실제 카메라 없이도 시연에서 mediamtx 주소로 끝까지 보여 줄 수 있다.
