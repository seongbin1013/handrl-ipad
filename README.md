# Handrl for iPad (웹앱)

아이패드 Safari에서 여는 Handrl. 손 인식 엔진은 Mac 앱(handrl.py)의 판단 코드를 그대로 옮겼음 (`js/engine.js`).

## 1. 맥에서 먼저 써 보기 (5분)
`아이패드앱_맥에서_미리보기.command` 를 더블클릭 → Chrome이 열리고 맥 카메라로 바로 써 볼 수 있음.
(localhost는 카메라를 허용해서, 아이패드에 올리기 전에 맥에서 확인 가능)

## 2. 아이패드에서 쓰기 = https 주소에 올리기
아이패드에서 카메라를 쓰려면 **https 주소**가 꼭 필요함. 둘 중 하나:

**A. GitHub Pages (무료 · 계속 쓰기 좋음)**
1. github.com 에서 새 저장소 만들기 (예: `handrl-ipad`, Public)
2. 이 폴더(ipad_web) 안의 파일을 전부 올리기 (Add file → Upload files → 끌어다 놓기)
3. Settings → Pages → Branch: `main` / `(root)` → Save
4. 1~2분 뒤 `https://아이디.github.io/handrl-ipad/` 가 생김 → 이 주소를 친구에게 보내면 됨

**B. Netlify Drop (가장 빠름)**
1. https://app.netlify.com/drop 접속 → ipad_web 폴더를 통째로 끌어다 놓기
2. 바로 https 주소가 나옴 (계정을 만들면 주소가 계속 유지됨)

## 3. 친구에게 보낼 안내
1. 링크를 아이패드 **Safari**로 열기
2. 공유 버튼 → **홈 화면에 추가** (앱처럼 전체 화면으로 열림)
3. 아이패드를 **가로로 세워 두고** 팔 길이만큼 떨어져서 튜토리얼 따라 하기
4. 끝 화면의 **결과 파일 저장하기** → 카톡으로 보내기 (손 관절 좌표만, 영상 없음)

## 폴더
- `js/engine.js` 제스처 엔진 (Mac과 같은 숫자·규칙) · `js/camera.js` 카메라·MediaPipe
- `js/app.js` 화면 흐름 · `js/pages.js` 화면 · `js/tutorial.js` 튜토리얼·맞춤
- `js/youtube.js` 유튜브 공식 플레이어 · `js/pdfview.js` PDF
- `vendor/` MediaPipe Tasks Vision 1.2.3 (Apache-2.0), pdf.js 4.10 (Apache-2.0) · 아이콘 Lucide (ISC)
- 손 인식 모델은 처음 열 때 Google 서버에서 받아서 아이패드에 저장함 (`models/` 폴더에 넣어 두면 그걸 먼저 씀)

## 시험
- `?demo=demo/rec1.json` : 카메라 대신 녹화한 손 기록으로 재생 (화면 시험용)
- `?reset=1` : 이 기기의 Handrl 저장 내용 지우기
- `node test/parity.mjs` : Mac(파이썬) 결과와 같은지 비교 (기록 20개, 494개 중 492개 같은 시각, 2개는 한 프레임 차이)
