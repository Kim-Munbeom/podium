실행 모델 ID: `claude-sonnet-5-5`

> **정정 안내(2026-12-02, `scaffold` 이후):** 이 문서는 설계 당시의 기록이라 본문은 고치지 않았다. 다음 두 곳은 이후 실측으로 바뀌었다. (1) `minimum_chrome_version`은 `"145"`가 아니라 `"147"`이다(`scaffold`가 BCD로 도출, 결정 요인 `Math.sumPrecise`). (2) D12의 인쇄 E2E `outerHTML` 우회는 필요하지 않다(`tests/e2e/helpers/findings.md`). 확정 내용은 계획서 `docs/plan/podium-extension.md`의 `## Heavy Design`이 우선한다.

# Podium `heavy-design` 설계 문서 (D1~D12 확정)

- ESCALATE 없음. 저장소 파일은 수정하지 않았고, 의존성 설치와 `goal` 명령 실행도 하지 않았다. 읽기와 웹 조회만 했다.
- 읽은 문서: `MEMORY.md`, `docs/plan/podium-extension.md` 전체, `docs/research/triage-report.md` 전체, `docs/research/platform-spike.md` 전체. `spikes/platform/run.mjs`는 측정 방식 확인에 필요한 범위만 읽었다. 스파이크의 `node_modules/pdfjs-dist` 파일은 직접 열어 확인했다.
- 근거 표기 규칙:
  - **[실측 Sn]**: `platform-spike.md`의 측정값. Chrome for Testing 157, unpacked 확장, 토글 ON, headful 환경이다.
  - **[TR §n]**: `triage-report.md`의 해당 장.
  - **[소스]**: triage가 인용한 Chromium main 브랜치 소스. Chrome 158 정식판과 같다는 것은 추정이다.
  - **[조사]**: 이번 설계 중 새로 확인한 사실.
  - **[추정]**: 측정하거나 확인하지 못한 것. 추정에 기대는 결정에는 그 사실을 명시했다.
- 이번 조사로 새로 알게 된 사실(triage와 스파이크 보고서에는 없는 내용):
  1. `pdfjs-dist@6.5.438`의 현대 빌드(`build/*.min.mjs`)는 `Map.prototype.getOrInsertComputed`를 폴리필 없이 직접 호출한다.
     - 워커와 메인 스레드 모두 해당된다.
     - 이 메서드는 MDN 브라우저 호환 데이터(BCD)에서 Chrome 145부터 지원이다.
     - `Promise.try`(Chrome 128)도 직접 호출한다.
     - `legacy/build`에만 폴리필이 있다.
     - 따라서 현대 빌드를 쓰면 최소 Chrome 버전은 145이다.
  2. `wasm/`에는 `qcms_nowasm_fallback.js`가 없다. `.wasm`을 빼면 ICC 색 변환(qcms)에는 JS 대체 경로가 없다.
  3. S6은 `cmaps:false`, `fonts:false`로 돌렸다. cMap과 표준 폰트 로딩 경로는 측정되지 않았다.
  4. 스파이크는 확장 브라우저를 모두 `headless:false`로 띄웠다. Puppeteer의 `page.pdf`는 headless에서만 된다는 것이 문서 기준이므로, 확장을 띄운 headful 브라우저에서는 PDF를 못 만들 가능성이 높다. 이것은 [추정]이다.
  5. S2는 PDF 탭에서 액션을 먼저 클릭해 `activeTab`을 부여한 뒤 뷰어 페이지에서 읽었는데도 실패했다. 탭 한정 `activeTab`은 확장 페이지의 `file://` 읽기를 열어 주지 않는다.

---

## 1. 결정 D1~D12

### D1 규약 이름

- **결정**
  - 접두사 없이 `data-aspect`, `data-transition`, `data-title`, `data-notes`, `data-skip`, `data-step`을 쓴다. 요소는 `section.slide`와 `aside.notes`다.
  - 노트는 `data-notes`와 `aside.notes` 둘 다 받는다.
  - 덱 속성은 `<body>`에만 둔다.
  - `data-skip`은 v1에 포함한다.
  - `data-podium-*`는 런타임이 쓰는 상태 표시용으로 예약한다. 작성자는 쓰지 않고, 파서는 무시한다.
  - 규약 v1의 속성 집합은 동결한다. 이후 확장은 추가만 하고, 모르는 `data-*`는 무시한다.
- **근거**
  - [TR §3]의 초안과 권장안.
  - 적용 범위가 `body`와 `section.slide` 안으로 한정되어 다른 라이브러리와 충돌 위험이 낮다.
  - 접두사가 없는 쪽이 Claude Code가 따르기 쉽다.
  - `aside.notes`, `data-notes`, `data-transition`은 널리 쓰이는 HTML 슬라이드 도구의 관례와 겹치는 이름이다. 이것은 일반 지식에 근거한 [추정]이고, 이 저장소에서 확인한 사실이 아니다.
  - 런타임 상태를 `data-podium-*`로 한정하면 종료 시 `removeAttribute`만으로 원복되고, I2(종료 후 `outerHTML` 동일)를 지키기 쉽다.
- **기각한 대안**
  - `data-podium-*` 접두사를 모든 속성에 붙이는 안. 길고 LLM이 오타를 낼 위험이 크다. 충돌 위험은 범위 한정으로 이미 낮다.
  - `<html>`이나 `<meta>`에도 덱 속성을 허용하는 안. 위치가 여러 개면 Claude Code가 헷갈리고 이득이 없다.
  - `aside.notes`만 받는 안. 한 줄 노트에는 속성이 더 간단하다.
  - `data-skip`을 빼는 안. 구현이 쉽고 "초안 슬라이드 숨기기" 수요가 분명하다.

### D2 캔버스 규칙

- **결정**
  - 캔버스 높이는 1080px로 고정한다. 너비는 `round(1080 × W / H)`다.
  - 비율 형식은 `W:H`뿐이다. 양쪽 모두 1~9999의 정수이고 앞뒤 공백은 허용한다.
  - 비율 범위는 1:4 이상 4:1 이하다(범위 밖이면 잘못된 값). 기본은 `16:9`다.
  - 16:9는 1920×1080, 4:3은 1440×1080, 16:10은 1728×1080, 1:1은 1080×1080, 21:9는 2520×1080이다.
  - 발표와 인쇄 중에는 Podium이 슬라이드 상자를 캔버스 크기, `box-sizing:border-box`, `overflow:hidden`으로 고정한다.
- **근거**
  - A6. [실측 S5]에서 `@page 1920px 1080px`은 1440×810pt에 3쪽이었다. 5000×2812px도 잘리지 않아, 4:1 상한인 4320×1080은 측정 범위 안에 든다.
  - 높이를 1080으로 고정하면 4:3 같은 비율에서도 "1080p 높이 기준" 글꼴 감각이 유지된다.
  - 고정 크기를 강제하므로 `section.slide`만 있어도 동작한다.
- **기각한 대안**
  - 너비 1920 고정: 4:3이 1920×1440이 되고 세로 비율에서 높이가 폭증한다.
  - `16/9`, `16x9`, 소수 비율 허용: 형식이 여러 개면 규약이 흐려진다. 잘못된 값은 기본값과 경고로 처리한다.
  - 상한 없음: `1000:1`이 100만 px 너비를 만든다.

### D3 주입 방식

- **결정**
  - 콘텐츠 스크립트를 `chrome.scripting.executeScript({files})`로 주입한다. 대상은 최상위 프레임뿐이고 `allFrames`는 쓰지 않는다.
  - 매니페스트에 `content_scripts`는 두지 않는다.
  - 번들은 `present.js`와 `print.js` 두 개이고 각각 형식은 IIFE다.
  - 명령은 주입 뒤 `tabs.sendMessage(tabId, msg, {frameId:0})`로 보낸다. 중복 주입은 `Symbol.for("podium.present.v1")` 같은 전역 가드로 막는다.
  - **DOM 비이동**: 노드를 옮기거나 복제하지 않는다.
  - 추가하는 것은 `data-podium-*` 속성, `<style data-podium-style>` 요소 하나, HUD 호스트 `<div data-podium-hud>` 하나뿐이다. 클래스와 인라인 스타일은 건드리지 않는다. 상세는 4장.
  - HUD는 `attachShadow({mode:"closed"})`로 격리한다. 호스트는 `<html>`의 마지막 자식이다.
  - `customElements`는 쓰지 않는다. 격리 세계에서는 쓸 수 없는 것으로 알고 있다. 이것은 [추정]이다.
  - 스타일은 `document.adoptedStyleSheets`를 쓰지 않고 `<style>` 요소로 넣는다. 발표 중 배율은 요소의 `textContent`를 다시 써서 바꾼다.
  - 키 처리는 `window`의 capture 단계 리스너 하나로 하고, 발표 중에만 건다.
- **근거**
  - [TR §2.3]의 권장. [실측 S1]에서 `activeTab`+`scripting` 주입이 `file://`에서 성공했고, 액션 클릭 전에는 거부됐다.
  - 인쇄 쪽 `@page`가 `<style>` 요소 형태의 [실측 S5]로만 확인됐다. `adoptedStyleSheets`와 `@page`의 조합은 미측정이라 `<style>`로 통일했다.
  - 속성만 추가하면 `removeAttribute`로 `class=""`, `style=""` 같은 잔여물 없이 원복된다.
  - `insertCSS`는 쓰지 않는다. 배율이 바뀔 때마다 서비스 워커 왕복이 필요하기 때문이다.
- **기각한 대안**
  - 확장 페이지에 덱을 읽어 오는 방식: 상대 경로 자원이 깨진다 [TR §2.3].
  - 슬라이드 복제 또는 이동: 작성자 CSS의 조상 선택자와 JS 상태가 깨진다.
  - 최상위 레이어(Popover) 방식: 속성 추가와 HUD 재표시 순서 관리가 복잡하고 미측정이다. v1에서는 "조상 중화"(4장)로 같은 문제를 푼다. 실제 덱에서 실패하면 v1.1 후보다.
  - `adoptedStyleSheets`: 이점이 거의 없고 미측정이다.
  - `commands`와 팝업을 SW 없이 쓰는 안: 주입 오케스트레이션은 SW에 둔다(D12).

### D4 노트 표시와 통신

- **결정**
  - 노트는 발표자 창(확장 페이지, `chrome.windows.create({type:"popup"})`)에서만 보여 준다. 슬라이드 화면 위 오버레이는 만들지 않는다.
  - 발표 탭의 `P` 키나 HUD 버튼이 `podium/open-presenter` 메시지를 SW에 보낸다. SW는 `sender.tab.id`로 `presenter/presenter.html?tab=<id>` 창을 만든다.
  - 발표자 창은 SW를 거치지 않고 `chrome.tabs.connect(tabId, {name:"podium-presenter"})`로 콘텐츠 스크립트에 직접 포트를 연다.
  - 상태의 권위는 콘텐츠 스크립트 하나다. 발표자 창은 `nav` 명령만 보내고, 화면은 `state` 방송만 반영한다. 같은 상태 전이 함수(`shared/navigation.ts`)를 거치므로 양방향 동기화가 충돌하지 않는다.
  - 이미 포트가 연결돼 있으면 `P`는 새 창을 만들지 않고 `focus` 메시지를 보낸다. 발표자 창이 `chrome.windows.update(현재 창 id, {focused:true})`를 호출한다.
  - 경과 시간은 `startedAt`을 콘텐츠 스크립트가 들고 있다가 `init`에 실어 보내고, 표시는 발표자 창이 한다. 창을 다시 열어도 시간이 이어진다.
  - 노트는 `textContent`로만 렌더링하고 `white-space: pre-wrap`을 쓴다.
- **근거**
  - [TR §2.3] "발표자 창은 확장 페이지로 권장". 발표 화면을 청중에게 공유하므로 오버레이는 노트를 노출한다.
  - `tabs.connect`와 `tabs.sendMessage`에는 `tabs` 권한이 필요 없다는 것이 문서 지식이다. 이것은 [추정]이고, E2E(`presenter.test.ts`)에서 권한 추가 없이 연결되는지 확인해야 한다.
  - MV3 서비스 워커는 유휴 시 종료된다. 동기화 경로에서 SW를 빼면 실패 모드가 줄어든다.
- **기각한 대안**
  - SW를 허브로 쓰는 포트: SW 재시작 시 포트 복구 로직이 필요하다.
  - 오버레이 노트: 청중에게 노출된다.
  - `storage` 이벤트나 `BroadcastChannel`: 출처가 달라 쓸 수 없고 `storage` 권한은 불필요해야 한다.

### D5 최종 권한 (D6과 함께 정리)

- **결정**
  - `permissions: ["activeTab", "scripting"]`로 한다.
  - `host_permissions`에 `file:///*`를 넣지 않는다. `optional_host_permissions`도 쓰지 않는다. 호스트 권한은 하나도 없다.
- **근거**
  - [실측 S1]: `activeTab`+`scripting`으로 `file://` HTML에 주입이 된다.
  - [실측 S2]: `file:///*`가 필요한 곳은 "확장 페이지가 `file://` PDF를 읽는" 경우뿐이다. D6에서 그 진입점을 만들지 않으므로 권한도 필요 없다.
  - `file:///*`를 넣어도 토글이 필요하므로 토글 마찰은 줄지 않는다 [TR §2.2]. PDF 뷰어의 파일 선택 경로가 오히려 토글 없이 동작한다는 장점을 잃는다.
  - `file:///*`와 `'wasm-unsafe-eval'`의 심사 영향은 미확인이다 [TR §2.5]. 쓰지 않으면 이 불확실성이 사라진다.
  - 설치 경고도 없고(`activeTab`, `scripting` 모두 "No warning" [TR §2.5]), 심사에서 호스트 권한 사유를 쓸 필요도 없다.
- **기각한 대안**
  - `host_permissions: ["file:///*"]`: 위 근거. 설치 경고는 없지만 심사 영향이 미확인이다.
  - `optional_host_permissions` + `chrome.permissions.request`: 요청 흐름과 `file:` 토글의 상호작용이 미측정이다. 매니페스트에 선언이 남아 사유 설명 부담도 생긴다. v1.1 후보로 남긴다.
  - `<all_urls>`, `tabs`, `webNavigation`, `declarativeNetRequest`, `debugger`, `downloads`: 모두 금지 [TR §2.5].

### D6 PDF 진입점 (D5와 한 묶음)

- **결정**
  - 진입점은 두 가지뿐이다. 뷰어 페이지의 "파일 선택" 버튼과 드래그 앤 드롭이다.
  - `?file=<url>`로 여는 경로, 현재 PDF 탭에서 확장 버튼으로 여는 경로, 로컬 PDF 자동 가로채기는 만들지 않는다.
  - DNR과 `webNavigation`은 쓰지 않는다. 확정이다.
  - 팝업의 "PDF 보기"는 `chrome.tabs.create`로 뷰어 탭을 연다.
  - PDF 탭에서 "발표 시작"을 눌러 `section.slide`를 못 찾으면, 안내에 "PDF는 'PDF 보기'에서 파일을 선택하세요"를 덧붙인다.
- **근거**
  - [실측 S2]에서 `activeTab`만으로는 확장 페이지가 `file://` PDF를 읽지 못했다(fetch와 XHR 모두 실패, 액션 클릭 뒤에도 마찬가지). `File`→`ArrayBuffer`→`getDocument({data})` 경로는 `file://` 읽기가 필요 없다 [TR §2.1].
  - 이 경로는 토글 없이 동작한다. http(s) PDF에도 같은 제약이 적용될 것이다. 이것은 S2에서 파일 스킴만 측정했으므로 [추정]이다.
  - DNR과 `webNavigation`은 [TR §2.2]의 표에서 비권장과 금지 판정이다.
- **기각한 대안**
  - PDF 탭 열기 + `file:///*`: D5 근거. 사용자가 파일을 다시 골라야 하는 불편이 남는다(6장 Q1).
  - 서비스 워커나 콘텐츠 스크립트가 PDF 바이트를 읽어 넘기는 안: 콘텐츠 스크립트의 `file:` fetch 가능 여부가 미측정이다.
  - Chrome PDF 뷰어 가로채기(PDF.js 방식): Chrome 기본 뷰어를 대체해 단일 목적 설명이 흐려진다 [TR §2.2].

### D7 PDF.js 구성

- **결정**
  - `pdfjs-dist@6.5.438`을 정확히 고정한다. 현대 빌드를 쓰고 `legacy/`는 쓰지 않는다.
  - `pdf.min.mjs`와 `pdf.worker.min.mjs`는 esbuild로 묶지 않고, `node_modules`의 파일을 바이트 그대로 `dist/pdfjs/`에 복사한다. 뷰어는 이를 ES 모듈로 불러온다. 스파이크의 `ext/pdfjs-viewer/viewer.mjs`가 같은 방식이다.
  - 자산은 `wasm/*_nowasm_fallback.js`(`openjpeg`, `jbig2`)와 `wasm/LICENSE_*`(`QUICKJS` 관련 제외), `cmaps/`, `standard_fonts/`, `iccs/`, `LICENSE`만 복사한다.
  - 제외 대상: `.wasm` 전부, `pdf.sandbox*`, `quickjs-eval.*`, `pdf.renderer*`, `.map`, `web/`, `image_decoders/`, `legacy/`.
  - `getDocument` 옵션은 `useWasm:false`, `wasmUrl`(`pdfjs/wasm/`), `cMapUrl`, `cMapPacked:true`, `standardFontDataUrl`, `iccUrl`, `isEvalSupported:false`, `enableScripting:false`다.
  - 워커는 `GlobalWorkerOptions.workerSrc = chrome.runtime.getURL("pdfjs/pdf.worker.min.mjs")`다.
  - `content_security_policy` 키는 두지 않는다. 기본 CSP를 쓰며 `'wasm-unsafe-eval'`도 `connect-src`도 넣지 않는다.
  - `wasm_unsafe_eval`을 빼는 데 대한 되돌림 조건은 3장과 7장에 둔다.
- **근거**
  - [실측 S6]: 기본 CSP에서도 텍스트와 JPX(좌 빨강, 우 파랑)가 렌더링됐다. WASM은 CSP에 막히고 `*_nowasm_fallback.js`로 대체됐다. `useWasm:false`는 경고 없이 바로 fallback을 쓴다. `.wasm` 파일이 없어도 기본 CSP에서 렌더링됐다(오류 로그만 남음).
  - [실측 S7]: `.wasm`을 뺀 구성(fallback만)이 4,227,051B, 전체 4,648,128B다. ZIP 압축 전 크기다.
  - [조사] 현대 빌드는 Chrome 145 이상이 필요하다(D10).
  - [소스/TR §2.1] 원본 바이트 유지는 라이선스 머리말 보존과 심사에서 "수정하지 않은 서드파티 코드" 검증을 쉽게 한다. triage가 권장한 "esbuild로 묶기"는 스파이크가 측정한 경로(비번들 복사)로 대체한다.
  - `'wasm-unsafe-eval'`과 `file:///*`의 심사 영향은 미확인이므로 쓰지 않는 것이 권한 최소화 원칙에 맞다 [TR §2.5].
  - **추정에 기대는 부분**
    - JBIG2와 ICC 경로는 S6에서 측정하지 못했다.
    - `qcms`에는 JS 대체가 없어 ICC 색 변환이 빠진다. 대부분의 슬라이드 PDF는 DeviceRGB라 영향이 작을 것으로 보지만 미측정이다.
    - `useWasm:false`와 `.wasm` 부재의 조합은 측정되지 않았다(S6은 둘을 따로 측정).
    - cMap과 표준 폰트 로딩 경로도 미측정이다.
    - 이 네 가지는 `pdf-viewer` E2E와 사람 확인 항목(D12)으로 보강한다.
  - 한국어 PDF를 위해 cmaps는 포함한다([TR §2.1]). `UniKS-*`와 `Adobe-Korea1-*`가 있는 것을 확인했다.
- **기각한 대안**
  - `'wasm-unsafe-eval'` + `.wasm` 포함: PDF.js 공식 확장의 방식이다 [TR §2.1]. 속도와 색 정확도 이득은 있지만 미측정이고 심사 영향도 미확인이다. 색이 눈에 띄게 어긋나면 되돌린다.
  - `connect-src 'self' blob: data:` 추가: 외부 전송 방지에 도움이 되지만 커스텀 CSP는 미측정이다. 코드 정적 검사와 E2E 네트워크 기록(I1)으로 대신한다.
  - `legacy/` 빌드: 최소 버전은 낮아지지만 미측정이다.
  - esbuild 번들: 라이선스와 해시 검증이 어렵다.
  - `sandbox`와 `quickjs` 포함: 슬라이드 보기에 불필요하고 eval 엔진이 눈에 띈다 [TR §2.1].

### D8 인쇄 CSS

- **결정**
  - **`@page`**: `@page { size: <W>px <H>px; margin: 0 }`로 px를 그대로 쓴다.
  - **쪽 나눔**: 발표 대상 슬라이드에 `data-podium-slide="<번호>"`를 붙인다. 첫 번째가 아닌 슬라이드에는 `break-before: page`를 준다. `break-after`는 마지막 쪽이 비는 것을 막으려고 쓰지 않는다.
  - **슬라이드 상자**: 폭·높이를 캔버스로 고정하고 `position:relative`, `margin:0`, `transform:none`, `overflow:hidden`, `box-sizing:border-box`, `print-color-adjust: exact`를 준다.
  - **숨김**: 슬라이드와 그 조상, 슬라이드 후손이 아닌 `body` 안 요소는 `display:none`. `aside.notes`는 숨긴다. `data-skip`은 `data-podium-skip`로 표시해 숨긴다.
  - **조상 중화**: 4장의 조상 중화를 인쇄에도 적용한다.
  - **단계, 전환, 애니메이션**
    - 인쇄 모드에서는 `data-podium-pending`을 붙이지 않으므로 단계 요소가 모두 보인다.
    - 슬라이드와 그 후손의 `animation`과 `transition`은 `none !important`.
  - **지연 로딩과 폰트**
    - `loading="lazy"` 이미지는 속성값을 기록한 뒤 `eager`로 바꾸고 `img.decode()`를 기다린다. 전체 대기 한도는 5초다.
    - `document.fonts.ready`를 기다린다.
    - 인쇄가 끝나면 속성을 기록한 값으로 되돌린다. 원래 속성이 없었으면 제거한다.
  - **스타일 삽입**: `<style data-podium-print>`를 `<head>` 끝(없으면 `<html>` 끝)에 넣는다. `afterprint`에서 제거한다.
  - **프로토콜**: `podium/print`는 `start`(prepare → `window.print()` → `afterprint`에서 cleanup), `prepare`, `cleanup`을 받는다. 제품 코드는 `start`만 쓰고, `prepare`와 `cleanup`은 E2E가 `page.pdf`를 붙이기 위한 내부 동작이다.
  - **팝업 안내 문구(초안)**: "인쇄 창에서 대상은 'PDF로 저장', 배율은 기본값(100%)으로 두세요. 여백과 머리글·바닥글은 자동으로 꺼집니다."
- **근거**
  - [실측 S5]: `@page 1920px 1080px` → 1440×810pt, 3장 → 3쪽, 모든 쪽 크기 같음. `1280px 720px` → 960×540pt. px와 인치 환산이 같으므로 px 그대로 쓴다. 이 측정은 `page.pdf({preferCSSPageSize, printBackground:true})` 경로이고, 사용자 인쇄 대화상자는 측정하지 않았다.
  - [TR §2.4]: `@page{margin:0}`이면 머리글·바닥글이 안 나온다. 단계 요소 전부 표시, 전환 끄기, `fixed` 요소 반복 방지.
  - `break-before` 선택은 [실측 S5]의 fixture가 `break-after` + `last-of-type`을 썼다는 점과의 차이이고, I5(쪽 수 = 슬라이드 수) 테스트로 확인한다.
- **기각한 대안**
  - 인치 환산: S5에서 px와 동일해 이득이 없다.
  - `debugger`의 `Page.printToPDF`, `chrome.printing`(ChromeOS 전용), `downloads`: [TR §2.4]에서 금지 또는 불가다.
  - `@media print` 안에만 규칙을 두는 안: 적용 범위는 줄지만 `@page`는 `@media` 안에 못 쓰므로 `<style>`을 인쇄 직전에만 삽입하는 쪽이 단순하다.
  - 잔여 `loading` 속성을 두는 안: I2에 어긋난다.
- **한계(미측정)**: `video`, `iframe`, `canvas`의 인쇄 결과, 인쇄 대화상자에서 배율이나 여백을 바꾼 경우, 대화상자가 `@page size`를 존중하는 방식은 미측정이다.

### D9 빌드와 테스트

- **결정**
  - **도구**: TypeScript(erasable 문법만, `erasableSyntaxOnly`), esbuild 단독, 바닐라 DOM, `node:test`, Puppeteer + Chrome for Testing.
  - **버전 고정**
    - `pdfjs-dist@6.5.438`, `esbuild@0.28.2`, `typescript@7.0.2`를 정확히 고정한다.
    - `puppeteer`는 스파이크가 측정한 `25.18.1`로 고정한다. 단 공개일이 2026-11-18 이전인지 `scaffold`가 `npm view puppeteer@25.18.1 time`으로 확인한다.
    - `@types/chrome`은 공개 2주 이상 지난 버전으로 고정한다.
    - `.npmrc`에 `save-exact=true`를 둔다.
  - **entry 규칙**: `src/**/*.entry.ts`는 `src/`와 `.entry`를 뗀 같은 상대 경로의 `.js`로 번들한다. 예를 들어 `src/content/present/present.entry.ts` → `dist/content/present/present.js`. SW와 콘텐츠 스크립트는 `format:"iife"`, 확장 페이지(팝업, 온보딩, 발표자, 뷰어)는 `format:"esm"`을 쓴다. 번들 옵션은 `minify:true`, `sourcemap:false`, `legalComments:"eof"`다.
  - **정적 파일**: `.html`, `.png`, `manifest.json`, 확장 페이지용 `.css`는 복사한다. `src/content/**/*.css`는 `loader:{".css":"text"}`로 문자열 import한다.
  - **import 규칙**: `src/shared/*`와 순수 로직 모듈은 `.ts` 확장자를 붙여 import한다(`allowImportingTsExtensions`, `noEmit`). 모듈 최상위에서 `chrome.*`나 DOM에 접근하지 않는다. Node 24의 타입 제거로 단위 테스트가 바로 돌려면 필요하다.
  - **DOM이 필요한 테스트**: jsdom은 쓰지 않는다. 파서 E2E는 확장 없이 일반 Chrome 페이지에서 `esbuild`로 번들한 `convention.ts`를 `page.addScriptTag({content})`로 넣어 검증한다(헬퍼 `bundleForPage`).
  - **npm 스크립트**: [TR §4]의 표를 그대로 쓴다.
  - **디렉터리**: [TR §4]의 초안을 따르되 `src/viewer`는 `viewer.entry.ts`, `viewer.html`, `viewer.css`를 둔다.
- **근거**: [TR §4]의 권장안, [실측] Node 24가 `.ts` 테스트를 바로 실행(1/1 pass, [TR §1]), [실측 S6] 비번들 pdfjs 로딩, [실측 D12 절] Puppeteer 25.18.1에서 `installExtension`이 필요함.
- **미확인**: TS 7에서 `erasableSyntaxOnly`가 지원되는지는 [추정]이다(A5와 TR §4). `scaffold`의 첫 단계에서 `tsc --noEmit`으로 확인하고, 안 되면 5.9 계열로 내리고 그 사실을 기록한다.
- **기각한 대안**: Vite와 CRXJS(계층만 늘어남), jsdom(실제 Chrome과 다름), pnpm과 yarn(의존성 5개뿐).

### D10 기타

- **결정**
  - **UI 언어**: 한국어 단일이다. `_locales`와 `default_locale`은 쓰지 않는다. 문자열은 모듈마다 `strings.ts` 한 파일에 모아 영어 추가가 쉽게 한다(6장 Q2).
  - **`minimum_chrome_version`**: `"145"`.
    - 근거: [조사] 현대 pdfjs 빌드의 `getOrInsertComputed` 직접 호출(BCD 기준 Chrome 145), `Promise.try`(128). 소스에서 폴리필이 없음을 grep으로 확인했다.
    - 스파이크는 Chrome 157에서 측정했으므로 145에서의 동작은 미측정이다.
    - `manifest-policy` 테스트가 값을 고정하고, `pdfjs-dist`를 올릴 때 이 값을 다시 점검한다.
  - **암호 PDF**: v1은 지원하지 않는다. `onPassword`에서 "암호가 걸린 PDF는 이 버전에서 열 수 없습니다"를 보여 주고 "다른 파일 선택"을 낸다.
  - **`storage` 권한**: 필요 없다는 것을 확정한다. 설정과 이어보기 기능이 없고, 경과 시간은 메모리에서 센다. `contextMenus`, `sidePanel`, `unlimitedStorage`도 쓰지 않는다.
  - **단축키(`commands`)**: `start-presentation`(`Alt+Shift+P`, 발표 시작과 종료 토글)과 `export-pdf`(기본 키 없음, 사용자가 `chrome://extensions/shortcuts`에서 지정)를 둔다. 추천 키가 충돌하면 Chrome이 무시하는 것으로 알고 있다. 이것은 [추정]이다.
  - **`version`**: `1.0.0`. `package.json`과 같아야 하고 정책 테스트가 확인한다.
- **근거**: [TR §7 D10], 위 조사.
- **기각한 대안**: `_locales` ko/en(전 문자열 이중 관리와 심사 부담, v1 범위 밖), `minimum_chrome_version` 131(TR의 후보): 근거가 `@page` 여백 상자뿐이라 PDF.js 요구와 맞지 않는다. 암호 PDF 입력창은 이득이 작다.

### D11 스토어

- **결정**
  - 개인정보 처리방침의 호스팅 위치는 `release-signoff`에서 사용자가 정한다(A9). 이 작업은 문서 본문(`docs/store/privacy-policy.md`)만 만든다.
  - 데이터 사용 공개: 어떤 데이터 종류도 수집하지 않음으로 체크하고, 인증 항목 세 가지에 동의한다.
  - 원격 코드: "아니오"다.
  - 단일 목적 문구와 권한별 사유는 3장 초안을 쓴다.
- **근거**: [TR §2.5]의 개인정보 탭 항목. [조사] CWS 개인정보 탭 문서는 매니페스트에 선언된 모든 권한에 사유 입력란이 있다고 한다. 수집이 없을 때 정책 URL이 필수인지는 문서에 없고 미확인이다.
- **기각한 대안**: 처리방침 없이 제출(필수 여부 미확인이라 위험), 지금 호스팅 위치 결정(A9에 따라 되돌리기 쉬워 미룸).

### D12 E2E 전략

- **결정**
  - **하네스 (`scaffold`가 `tests/e2e/helpers/`에 제공)**
    - `launchBrowser()`: `puppeteer.launch({headless:false, enableExtensions:true})` 뒤 `browser.installExtension(distPath)`. `enableExtensions:[경로]`는 쓰지 않는다 [실측 D12 절, L6].
    - 서비스 워커는 `waitForTarget`으로 잡아 `worker.evaluate`로 `chrome.*`를 호출한다.
    - `activate(page, extension)`: `page.triggerExtensionAction(extension)`으로 `activeTab`을 얻는다. 팝업 타깃이 열리면 닫는다 [실측 S1, S3].
    - `injectAndSend(worker, tabId, files, message)`: SW에서 `executeScript({files})` 후 `tabs.sendMessage`. 운영 경로와 같은 호출을 쓴다.
    - `bundleForPage(entry)`: esbuild로 문자열 번들(파서 테스트용).
    - `makePdf(html, options)`: headless 보조 브라우저의 `page.pdf`로 PDF 바이트를 만든다(뷰어와 인쇄 테스트용).
    - `file://` fixture는 `pathToFileURL`로 연다. unpacked 확장의 토글 기본값이 ON이므로 [실측 S1: isAllowedFileSchemeAccess=true] 가능하다.
    - 로컬 `http.createServer`(127.0.0.1) 덱도 `activeTab`으로 주입되는지 `entry.test.ts`에서 확인한다. 호스트 권한이 없어도 된다는 것은 문서 지식이고, 로컬 http는 미측정이다.
  - **인쇄 E2E**: 확장 브라우저(headful)에서는 `page.pdf`를 못 쓴다고 보고 [추정], 다음 절차를 쓴다.
    1. headful에서 `print.prepare`를 보낸다.
    2. `document.documentElement.outerHTML`을 같은 폴더의 임시 HTML로 저장한다.
    3. headless 보조 브라우저로 열어 `page.pdf({preferCSSPageSize:true})`를 만든다.
    4. 쪽 수와 크기를 `pdfjs-dist`로 검사한다.
    5. `print.cleanup` 후 `outerHTML`이 처음과 같은지 검사한다.
    - 새 headless에서 확장이 로드되는지(Puppeteer 25.18.1, CfT 157)는 미측정이다. 되면 이 우회가 필요 없다.
  - **토글 OFF**: Puppeteer로 끌 수 없다 [실측 한계]. 주입 실패 분류를 `src/background/inject-failure.ts`의 순수 함수 `classifyInjectionFailure({message, fileAccess})`로 분리하고, `tests/unit/inject-failure.test.ts`에서 `fileAccess:false` 스텁과 S1에서 측정한 오류 문자열("Cannot access contents of the page. Extension manifest must request permission to access the respective host.")로 테스트한다. 실제 흐름은 사람이 확인한다.
  - **`commands` 경로**: E2E로는 키 입력을 흉내 낼 수 없다. `handleCommand(command, tab, deps)`를 단위 테스트하고 실제 키는 사람이 확인한다.
  - **전체화면(`F` 키)**
    - S4 결과에 따라 `requestFullscreen()`은 액션 클릭 직후가 아니라 발표 중 `F` 키 입력에서 호출한다.
    - 기본 `npm test`에서는 `F` 입력 뒤 발표가 유지되고 HUD가 정상인지만 확인한다.
    - `document.fullscreenElement` 단언은 `PODIUM_E2E_FULLSCREEN=1`일 때만 켠다. S4의 대조군이 실행마다 달랐고, `page.evaluate`가 제스처로 인정될 수 있어서다.
  - **사람이 확인할 항목**
    1. 정식판 Chrome 158에 unpacked 로드, 토글 OFF/ON 각각에서 안내와 발표 동작.
    2. 토글 변경 시 확장 재로드로 열려 있던 뷰어와 온보딩 탭이 닫히는 것.
    3. `Alt+Shift+P` 단축키와 실제 `F` 전체화면.
    4. 실제 인쇄 대화상자의 "PDF로 저장" 결과(쪽 수, 크기, 배경색).
    5. 외부 모니터에서 발표자 창 배치.
    6. Keynote와 PowerPoint, Google Slides가 내보낸 PDF 3종의 색과 한글 폰트(D7 한계).
    7. Claude Code가 만든 실제 덱 3종(`ux-signoff`의 입력).
  - E2E는 디스플레이가 필요하다(S1~S4가 headful, 약 1분). CI 실행은 v1 범위 밖이다.
- **근거**: [실측 S1, S3, D12 절, L6], [TR §4] 테스트 전략.
- **기각한 대안**: `--load-extension`(정식판 137부터 미지원, A8), 팝업 직접 주입을 기본으로 삼는 안(SW 경유와 같은 경로를 시험해야 하므로 기각, 팝업 직접 주입은 S3에서 측정된 대체안으로 남김), 전체화면 단언을 기본 테스트에 넣는 안(불안정).

---

## 2. 규약 v1 확정 스펙 (Podium Slide Convention v1)

### 2.1 최소 형태와 전체 예

최소 요건은 `section.slide` 하나 이상이다. 속성이 하나도 없어도 발표와 내보내기가 동작한다. 이 경우 비율은 16:9, 전환은 없음, 노트는 없음, 단계는 없음이다.

```html
<!doctype html>
<html lang="ko">
<head><meta charset="utf-8"><title>발표 제목</title><style>/* 2.5 권장 스니펫 */</style></head>
<body data-aspect="16:9" data-transition="fade">
  <section class="slide" data-title="소개">
    <h1>Podium</h1>
    <ul><li data-step>첫째</li><li data-step>둘째</li></ul>
    <aside class="notes">발표자 노트(평문)</aside>
  </section>
  <section class="slide" data-notes="짧은 노트" data-transition="slide">…</section>
  <section class="slide" data-skip>초안(발표와 PDF에서 제외)</section>
</body>
</html>
```

### 2.2 속성과 요소 표

| 위치 | 이름 | 값 형식 | 기본값 | 잘못된 값의 처리 |
|---|---|---|---|---|
| 문서 | `section.slide` (클래스 토큰 `slide`를 가진 `section` 요소) | 요소 | 없음 | 슬라이드가 0장이면 안내만 하고 페이지는 바꾸지 않는다. 다른 `section.slide` 안에 중첩된 것은 슬라이드로 치지 않고 `nested-slide` 경고를 남기며 부모 슬라이드의 내용으로 둔다. |
| `<body>` | `data-aspect` | `W:H`. 정수 1~9999, 공백 허용, 비율 1:4~4:1 | `16:9` | 기본값 적용 + `invalid-aspect` 경고(`16x9`, `0:9`, `abc`, `1000:1` 등). 발표는 계속한다. |
| `<body>` | `data-transition` | `none` \| `fade` \| `slide` (앞뒤 공백과 대소문자 무시) | `none` | 기본값 + `invalid-transition` 경고 |
| `section.slide` | `data-title` | 텍스트(앞뒤 공백 제거, 연속 공백은 하나로) | 슬라이드 안의 첫 `h1`~`h3` 텍스트, 없으면 "슬라이드 N" (N은 발표 순번) | 빈 문자열이면 기본값 규칙을 따른다. 경고 없음. |
| `section.slide` | `data-notes` | 평문 | 노트 없음 | 해당 없음(어떤 문자열이든 평문). HTML은 해석하지 않는다. |
| `section.slide` 안 | `aside.notes` | 요소. `textContent`만 사용 | 노트 없음 | 해당 없음. 여러 개면 문서 순서대로 모두 쓴다. |
| `section.slide` | `data-transition` | 위와 같음. 이 슬라이드로 들어올 때 적용 | 덱 기본값 | 덱 기본값 + `invalid-transition` 경고 |
| `section.slide` | `data-skip` | 값 없는 불리언. 속성이 있으면 제외. 값이 `false`(대소문자 무시)이면 제외하지 않음 | 제외하지 않음 | 해당 없음. `false` 이외의 값은 모두 제외로 본다. |
| 슬라이드 안 요소 | `data-step` | 값 없음 또는 1~9999의 정수 | 단계 없음(항상 보임) | 정수가 아니거나 범위 밖이면 값 없음으로 보고 `invalid-step` 경고. 슬라이드 요소 자체의 `data-step`은 무시한다. |

노트 병합 규칙: `data-notes`, 그다음 각 `aside.notes`의 순서로, 앞뒤 공백을 자르고 비어 있지 않은 것만 `\n`으로 잇는다. 발표자 창은 이를 `pre-wrap`으로 표시한다.

`data-step` 번호 규칙: 값이 있으면 그 정수가 키이고, 값이 없으면 같은 슬라이드에서 문서 순서상 앞선 단계 요소의 키 + 1이다. 앞선 단계 요소가 없으면 1이다. 키가 같은 요소는 동시에 나타난다. 실제 단계 번호는 서로 다른 키를 오름차순으로 센 순번(1~maxStep)이다. 인쇄에서는 모두 보인다.

### 2.3 공통 규칙

1. 슬라이드는 `section.slide`를 문서 순서대로 모은다. 발표 순번은 `data-skip`을 뺀 뒤 1부터 센다. URL 해시 `#3`은 3번째 발표 슬라이드다.
2. 해시는 `^#\d+$`만 읽는다. 범위 밖(`#0`, `#999`)이나 숫자가 아닌 해시는 무시하고 1번에서 시작한다. 발표 중에는 이동할 때마다 `history.replaceState`로 `#N`을 갱신하고, 종료하면 시작 전 URL로 되돌린다.
3. 모르는 `data-*` 속성은 무시한다. `data-podium-*`는 런타임 예약이며 작성자는 쓰지 않는다.
4. 값이 잘못되면 기본값을 쓰고 `warnings[]`에 `{code, message}`로 기록한다. 코드는 `invalid-aspect`, `invalid-transition`, `invalid-step`, `nested-slide`다. 발표와 내보내기는 계속된다.
5. 슬라이드를 하나도 찾지 못하면 "규약에 맞는 슬라이드(section.slide)를 찾지 못했습니다"를 띄운다. 모두 `data-skip`이면 "발표할 슬라이드가 없습니다(모든 슬라이드가 data-skip)"를 띄운다. 어느 쪽이든 페이지는 바꾸지 않는다.
6. 렌더링 계약: 작성자는 캔버스 px 기준(높이 1080)으로 스타일을 쓴다. 발표 중에는 Podium이 현재 슬라이드를 캔버스 크기로 고정하고 비율을 유지해 확대·축소한다. 남는 영역은 검은 여백이다. 인쇄에서는 슬라이드 하나가 한 쪽이다.
7. 슬라이드를 기본 상태에서 `display:none`으로 숨기지 않는다. 숨기면 Podium이 `block`으로 강제하고 경고를 남긴다. `section.slide` 조상에 `transform`, `filter`, `contain`, `perspective`는 쓰지 않는 것이 좋다(Podium이 중화하지만 권장하지 않는다).
8. 슬라이드 밖 `body` 직속 텍스트나 요소는 발표와 인쇄에서 숨겨진다. `section.slide`는 `<body>`나 `<main>`의 직접 자식으로 두는 것을 권장한다.
9. 슬라이드는 최상위 프레임에만 있어야 한다. `iframe` 안 슬라이드는 대상이 아니다.
10. 파서는 문서를 바꾸지 않는 순수 읽기다(I3).

### 2.4 키 조작

| 동작 | 키 |
|---|---|
| 다음 | `→`, `↓`, `Space`, `PageDown` (남은 단계가 있으면 단계부터 진행) |
| 이전 | `←`, `↑`, `PageUp`, `Shift+Space` (단계가 있으면 단계부터 되돌림. 이전 슬라이드로 돌아오면 모든 단계가 보이는 상태) |
| 처음 / 끝 | `Home` / `End` (`End`는 마지막 슬라이드의 마지막 단계) |
| 전체화면 | `F` (발표 중 사용자 키 입력에서만 호출. S4에 따라 액션 클릭 직후에는 호출하지 않는다) |
| 발표자 창 | `P` |
| 종료 | `Esc` (전체화면 중에는 브라우저가 먼저 전체화면을 닫으므로 두 번째 `Esc`가 발표를 끝낸다) |

- 처리한 키만 `preventDefault`와 `stopImmediatePropagation`을 한다. 작성자 핸들러와 이중으로 이동하는 것을 막기 위해서다.
- `Ctrl`, `Meta`, `Alt` 조합과 `input`, `textarea`, `select`, `contenteditable`에 포커스가 있을 때는 건드리지 않는다.
- 이동은 경계에서 멈춘다(처음에서 이전, 끝에서 다음은 변화 없음, I4).
- PDF 뷰어도 같은 키를 쓴다(단계와 발표자 창 제외).

### 2.5 권장 CSS 스니펫 (Claude Code 안내 문서에 싣는다)

```html
<style>
  html, body { margin: 0; background: #f3f4f6; }
  section.slide {
    box-sizing: border-box;
    width: 1920px;          /* data-aspect에 맞춘 너비: 16:9=1920, 4:3=1440, 16:10=1728, 1:1=1080 */
    height: 1080px;
    overflow: hidden;
    position: relative;
    margin: 0 auto 24px;    /* 일반 열람 때의 간격. 발표와 인쇄에서는 Podium이 0으로 둔다 */
    padding: 80px;
    background: #fff;
    font: 40px/1.5 system-ui, sans-serif;
  }
  section.slide aside.notes { display: none; }
</style>
```

### 2.6 Claude Code 안내 요약 (`docs/spec/claude-code-guide.md` 첫머리용 7줄)

1. 슬라이드는 `<section class="slide">`로 쓴다. 이것만으로 충분하다.
2. 스타일은 1080px 높이 기준으로 쓰고 2.5의 스니펫을 `<head>`에 넣는다.
3. 노트는 `<aside class="notes">`나 `data-notes`에 평문으로 쓴다.
4. 한 슬라이드씩 나타낼 요소에는 `data-step`을 붙인다.
5. 비율은 `<body data-aspect="4:3">`, 전환은 `<body data-transition="fade">`. 슬라이드마다 `data-transition`으로 덮어쓸 수 있다.
6. 제외할 슬라이드에는 `data-skip`을 붙인다.
7. 슬라이드를 `display:none`으로 숨기지 말고, 조상에 `transform`을 걸지 않는다. 자체 키 처리 JS는 필요 없다.

---

## 3. 확정 매니페스트 초안

```json
{
  "manifest_version": 3,
  "name": "Podium",
  "version": "1.0.0",
  "description": "규약에 맞춘 HTML을 슬라이드로 발표하고 PDF로 내보내며, PDF 파일을 슬라이드처럼 한 쪽씩 보여 줍니다.",
  "minimum_chrome_version": "145",
  "icons": { "16": "icons/icon-16.png", "32": "icons/icon-32.png", "48": "icons/icon-48.png", "128": "icons/icon-128.png" },
  "action": {
    "default_title": "Podium",
    "default_popup": "popup/popup.html",
    "default_icon": { "16": "icons/icon-16.png", "32": "icons/icon-32.png" }
  },
  "background": { "service_worker": "background/service-worker.js" },
  "permissions": ["activeTab", "scripting"],
  "commands": {
    "start-presentation": {
      "suggested_key": { "default": "Alt+Shift+P", "mac": "Alt+Shift+P" },
      "description": "슬라이드 발표 시작/종료"
    },
    "export-pdf": { "description": "PDF로 내보내기(인쇄 창 열기)" }
  }
}
```

- 이 초안에 **없는 키**: `host_permissions`, `optional_host_permissions`, `optional_permissions`, `content_scripts`, `web_accessible_resources`, `content_security_policy`, `externally_connectable`, `declarative_net_request`, `side_panel`, `default_locale`. 매니페스트 정책 테스트가 이 부재를 단언한다.
- `description`은 132자 이하이며 위 문장은 한국어 약 60자다.
- **작업별 소유**
  - `scaffold`: `action`은 `default_title`과 `default_icon`만 둔다. `default_popup`이 없으면 액션 클릭 시 `action.onClicked`가 호출되고, 하네스는 이 경로로 `activeTab`을 얻는다(S1 측정 경로). SW에는 비어 있는 `onClicked` 리스너를 둔다.
  - `entry-wiring`: `default_popup`과 `commands`를 더하고 `onClicked`를 제거한다. 팝업이 있으면 `onClicked`는 호출되지 않는다.
- **정책 테스트 단언**
  - `permissions`의 집합이 `{activeTab, scripting}`의 부분집합이다.
  - 위의 부재 키가 모두 없다.
  - `minimum_chrome_version`이 `"145"`다.
  - `version`이 `package.json`과 같다.
  - `commands` 키가 `{start-presentation, export-pdf}`의 부분집합이다.
  - `background.service_worker`와 `default_popup`이 가리키는 파일이 `dist`에 있다.
  - 매니페스트가 가리키는 아이콘이 모두 있다.
- 되돌림 경로: `'wasm-unsafe-eval'`이나 `file:///*`를 나중에 넣으면 이 단언과 3장의 사유, `package-contents` 테스트(`.wasm` 부재 단언)를 함께 바꿔야 한다. 되돌릴 조건은 D7의 색 문제나 사용자 요구(6장 Q1)다.

### 권한별 스토어 제출용 사유 초안

| 항목 | 한국어 초안 | English draft |
|---|---|---|
| `activeTab` | 사용자가 툴바 아이콘, 팝업 버튼 또는 단축키로 Podium을 실행한 그 순간의 현재 탭에서만, 슬라이드 규약을 따르는 HTML 페이지를 발표 화면으로 바꾸거나 PDF 인쇄용으로 준비하기 위해 필요합니다. 모든 사이트에 상시 접근하는 호스트 권한을 요청하지 않기 위해 사용합니다. | Needed only to turn the current tab into a slide show, or prepare it for printing to PDF, at the moment the user invokes Podium from the toolbar icon, popup, or keyboard shortcut. It is used instead of broad host permissions, so Podium never has standing access to any site. |
| `scripting` | `activeTab`이 부여된 탭에 확장 프로그램 패키지에 포함된 발표용·인쇄용 스크립트 파일을 `chrome.scripting.executeScript`로 넣기 위해 필요합니다. 넣는 코드는 모두 패키지 안에 있으며 원격에서 받는 코드는 없습니다. | Needed to inject the presentation and print scripts that are bundled in the extension package into the tab granted by `activeTab`, using `chrome.scripting.executeScript`. All injected code ships in the package; no remote code is loaded. |
| `host_permissions` | 선언하지 않습니다. | Not declared. |
| `commands` (권한 아님) | 단축키로 발표를 시작하고 PDF 내보내기를 실행하기 위한 매니페스트 키입니다. 사유 입력란은 없습니다. | Manifest key for the keyboard shortcuts that start a presentation and open the print-to-PDF flow. It is not a permission and has no justification field. |
| 원격 코드 | 아니요. 모든 JavaScript와 자산은 패키지에 포함되어 있습니다. | No. All JavaScript and assets are included in the package. |
| 단일 목적 | Podium은 슬라이드 발표 도구입니다. 슬라이드 규약을 따르는 HTML을 발표 화면으로 보여 주고, 같은 문서를 슬라이드 크기의 PDF로 인쇄 저장하게 하며, PDF 파일을 한 쪽씩 발표 화면처럼 보여 줍니다. | Podium is a slide presentation tool. It presents HTML that follows a slide convention, lets the user print the same document to slide-sized PDF, and shows a PDF file one page at a time like a slide deck. |
| 데이터 사용 | 수집하는 데이터 없음. 모든 처리는 브라우저 안에서 이루어지고 외부로 전송하지 않습니다. 선택한 PDF와 HTML 내용은 기기를 떠나지 않습니다. | No data collected. Everything runs in the browser and nothing is transmitted. The content of chosen PDF and HTML files never leaves the device. |

---

## 4. 아키텍처 개요

### 4.1 모듈 경계

| 모듈 | 책임 | 경계 규칙 |
|---|---|---|
| `src/shared/convention.ts` | 값 파서(`parseAspect`, `parseTransition`, `parseStepKey`, `normalizeTitle`)와 `parseDeck(root)` | 순수 읽기. 값 파서는 DOM과 `chrome.*` 없이 Node에서 돈다. 모듈 최상위에서 DOM에 접근하지 않는다. |
| `src/shared/navigation.ts` | `(index, step)` 상태 전이(`next`, `prev`, `first`, `last`, `goto`) | 순수 함수. 불변식 I4를 지킨다. |
| `src/shared/messages.ts` | 모든 메시지 타입과 타입 가드 | `present-runtime`이 처음 만들고 `presenter-view`, `entry-wiring`이 확장한다. |
| `src/content/present/` | 발표 런타임, HUD, 키 처리, 명령 수신, 포트 서버 | 배포 단위는 `present.js` 하나다. `convention.ts`를 번들에 포함한다. |
| `src/content/print/` | 인쇄 준비와 원복 | `print.js` 하나. 발표 모듈과 파일을 공유하지 않는다(병렬 작업의 `writeScope` 충돌 방지). |
| `src/background/` | 오케스트레이터: 주입, 실패 분류, 단축키, 발표자 창 생성, 설치 시 온보딩 열기 | `service-worker.entry.ts`는 등록만 하고, 로직은 파일별로 나눈다(`inject-failure.ts`, `run-mode.ts` 등). |
| `src/popup/` | 버튼 3개와 실패 안내 | 주입을 직접 하지 않고 SW에 `podium/run`을 보낸다. |
| `src/onboarding/` | 설치 시 안내 | `isAllowedFileSchemeAccess()` 상태 표시, 설정 열기 버튼, "PDF 보기는 토글이 필요 없다"는 설명. |
| `src/presenter/` | 발표자 창 | 노트, 다음 제목, 경과 시간, 이동 버튼. |
| `src/viewer/` | PDF 뷰어 | `dist/pdfjs/`의 원본 파일을 읽는다. |

### 4.2 메시지 흐름

```
[팝업]  --runtime.sendMessage {podium/run, mode, tabId}-->  [서비스 워커]
[단축키] --commands.onCommand(command, tab)------------->  [서비스 워커]
[서비스 워커] --scripting.executeScript({files})--> [탭 콘텐츠 스크립트 (격리 세계)]
[서비스 워커] --tabs.sendMessage {podium/present|print, action}, {frameId:0}--> [콘텐츠 스크립트] --응답--> [서비스 워커] --응답--> [팝업]
[콘텐츠 스크립트(P 키)] --runtime.sendMessage {podium/open-presenter}--> [서비스 워커] --windows.create(presenter.html?tab=id)--> [발표자 창]
[발표자 창] --tabs.connect(tabId, {name:"podium-presenter"})--> [콘텐츠 스크립트]
   콘텐츠 → 발표자: init {deck:{title,total,slides[{title,notes,stepCount}]}, state:{index,step}, startedAt}
   콘텐츠 → 발표자: state {index,step}   (이동이 일어날 때마다 모든 포트에 방송)
   콘텐츠 → 발표자: ended                (발표 종료 또는 페이지 이탈)
   발표자 → 콘텐츠: nav {op: next|prev|first|last|goto, index?}
   발표자 → 콘텐츠: focus는 반대 방향(콘텐츠 → 발표자)
```

- 서비스 워커의 `podium/run` 응답은 `{ok:true, warnings}` 또는 `{ok:false, reason, fileAccess}`다. `reason`은 `denied`, `no-slides`, `all-skipped`, `context-invalid`, `unknown` 중 하나다.
- `denied`일 때 `fileAccess`가 `false`면 안내 문구는 두 가지를 모두 보여 준다. "로컬 HTML 파일(`file://`)이면 '파일 URL에 대한 액세스 허용'을 켜세요. `chrome://` 페이지와 웹 스토어 페이지에서는 쓸 수 없습니다." `fileAccess`가 `true`면 제한 페이지 안내만 보여 준다.
  - 토글이 꺼진 `file://` 탭에서는 `activeTab`이 부여되지 않는다. 그래서 `tab.url`을 읽을 수 없어 URL로는 원인을 구분하지 못한다. 이 판단은 A7의 소스 읽기를 바탕으로 한 추론이다([추정]). 분류는 `fileAccess`와 오류 문자열로만 한다.
- 안내 링크("확장 프로그램 설정 열기")는 `chrome.tabs.create({url:"chrome://extensions/?id="+chrome.runtime.id})`로 연다. `<a href>` 이동은 막혀 있다고 알려져 있어 쓰지 않는다 [TR §2.2]. 토글을 바꾸면 확장이 다시 로드되어 열린 확장 탭이 닫히고 콘텐츠 스크립트가 고아가 된다. 안내에 이를 적고 "페이지 새로고침 후 다시 실행"을 안내한다.
- 콘텐츠 스크립트의 `chrome.runtime` 호출이 "Extension context invalidated"류로 던지면 HUD에 새로고침 안내를 띄우고 발표를 종료한다.
- 팝업이 이미 열려 있어도 `activeTab`은 확장 전체, 탭 단위로 부여되므로 SW가 주입할 수 있다고 본다. S3은 팝업에서 직접 주입한 경우만 측정했다. SW 경유는 미측정이라 `entry-wiring` E2E에서 확인하고, 실패하면 팝업 직접 주입(S3 측정 경로)으로 바꾼다.
- `podium/present`: `action`은 `start`, `stop`, `toggle`. `start`는 이미 발표 중이면 변화 없이 `active:true`로 응답한다(멱등). 응답은 `{ok:true, active, total, warnings}` 또는 `{ok:false, reason:"no-slides"|"all-skipped"}`.
- `podium/print`: `action`은 `start`, `prepare`, `cleanup`. 발표 중이면 먼저 발표를 끝낸다. 응답은 `{ok, pages, warnings}`.
- 메시지 수신기는 자기 `type` 접두사(`podium/present`, `podium/print`)만 처리하고 나머지는 응답하지 않는다. 번들이 둘이어도 충돌하지 않는다.

### 4.3 주입 방식과 원복 방식

**추가하는 것 (모두 종료 때 제거)**

| 추가물 | 용도 | 원복 |
|---|---|---|
| `data-podium-active`(`<html>`) | 발표 모드 표시 | `removeAttribute` |
| `data-podium-slide="<번호>"`, `data-podium-skip` | 발표 대상 슬라이드와 제외 슬라이드 표시 | `removeAttribute` |
| `data-podium-current`, `data-podium-dir`(`forward`\|`backward`) | 현재 슬라이드와 진입 방향 | `removeAttribute` |
| `data-podium-pending` | 아직 나타나지 않은 단계 요소(`visibility:hidden`) | `removeAttribute` |
| `data-podium-chain` | 슬라이드의 모든 조상(`html`과 `body` 포함) | `removeAttribute` |
| `<style data-podium-style>` | 발표 스타일. 배율은 크기를 바꿀 때 `textContent`를 다시 쓴다. | 요소 제거 |
| `<div data-podium-hud>` + 닫힌 Shadow DOM | HUD(번호 `3 / 12`, 이동 버튼, 힌트, 경고 토스트). 유휴 2초 뒤 숨김. | 요소 제거 |
| `window` capture `keydown`, `resize`, `pagehide` 리스너 | 키 처리, 배율 갱신, 이탈 시 정리 | `removeEventListener` |
| `history.replaceState` 해시 | 번호 공유 | 시작 전 `location.href`로 `replaceState` |
| 전체화면 | `F` 키 | `document.exitFullscreen()` |
| (인쇄) `loading` 속성 임시 변경 | 지연 로딩 이미지 | 기록한 값으로 복구, 원래 없으면 제거 |

작성자 요소의 클래스와 인라인 `style`은 건드리지 않는다. 시작 전 `scrollX`, `scrollY`를 기록해 두었다가 종료 때 `scrollTo`로 복구한다. 이렇게 하면 `outerHTML`, 스크롤, URL이 시작 전과 같아진다(I2).

**발표 모드의 화면 구성**
- `html`: 배경 검정, `overflow:hidden`.
- 슬라이드가 아니고 조상도 후손도 아닌 `body` 안 요소는 `display:none !important`다.
  - 선택자: `body *:not([data-podium-slide]):not([data-podium-chain]):not([data-podium-slide] *)`.
  - `data-podium-slide`이면서 `data-podium-current`가 아닌 슬라이드와 `data-podium-skip` 슬라이드도 숨긴다.
- 현재 슬라이드는 `position:fixed; left:0; top:0; width:<W>px; height:<H>px; box-sizing:border-box; overflow:hidden; margin:0; transform-origin:0 0; transform:translate(<x>px,<y>px) scale(<s>); z-index:2147483646`이다.
  - `s = min(innerWidth/W, innerHeight/H)`다.
  - `x`와 `y`는 중앙 정렬 값이다.
- 현재 슬라이드의 `display`는 작성자 값을 그대로 둔다. 계산된 값이 `none`이면 `block`으로 강제하고 경고를 남긴다.
- 전환은 진입하는 슬라이드에만 CSS 애니메이션을 준다. 애니메이션 대상은 `transform`이 아니라 `opacity`와 개별 속성 `translate`다(배율용 `transform`과 충돌하지 않도록). `fade`는 200ms 불투명도, `slide`는 방향에 따른 짧은 수평 이동이다. `prefers-reduced-motion: reduce`이면 없음으로 처리한다.
- 조상 중화: `[data-podium-chain]`에는 `transform:none; filter:none; backdrop-filter:none; perspective:none; contain:none; will-change:auto; clip-path:none; mask:none; opacity:1; container-type:normal`을 `!important`로 준다. `position:fixed`가 조상의 변형 상자 안에 갇히는 문제를 막기 위해서다. 인쇄에서는 여기에 `display:block; position:static; width:auto; height:auto; min-height:0; max-height:none; overflow:visible; margin:0; padding:0; border:0`을 더한다.
- 시작 직후 `getBoundingClientRect()`로 현재 슬라이드의 위치가 기대 위치와 2px 이상 어긋나면 HUD에 "슬라이드 위치가 어긋날 수 있습니다" 경고를 낸다. 조상 중화가 못 막는 경우를 사용자에게 알리는 안전장치다.
- 이 구성은 최상위 레이어(Popover)와 달리 일반 레이어에서 `z-index`로 위에 놓는 방식이다. 상위 스태킹 컨텍스트에 갇히면 HUD가 슬라이드 아래로 갈 수 있으므로, HUD 호스트는 `<html>`의 마지막 자식이고 `z-index:2147483647`이다. 실제 덱에서 어긋나는지는 미측정이다(7장).

**인쇄 모드**는 D8의 구성이며 같은 표시 방식(`data-podium-slide`, `data-podium-skip`, `data-podium-chain`, `<style data-podium-print>`)을 쓴다. 발표 모드와 인쇄 모드가 동시에 켜지지 않는다.

**실패 처리**
- 이미 발표 중인데 다시 실행: 멱등, 변화 없음.
- 확장이 재로드되어 고아가 된 스크립트와 새 주입이 겹치면, 새 격리 세계는 이전 상태를 기억하지 못한다. 새 주입은 `data-podium-active`가 남아 있는 것을 감지하면 `reason:"context-invalid"`로 응답하고 새로고침을 안내한다. 이전 상태를 복원하려 하지 않는다.

### 4.4 PDF 뷰어의 데이터 흐름

```
[사용자]  파일 선택 버튼 또는 드롭
   ↓ File (Blob)
[viewer.js (확장 페이지)]  검사: 크기 0, 앞 1024바이트 안에 "%PDF-" 없음 → 오류 표시
   ↓ await file.arrayBuffer() → Uint8Array
   ↓ pdfjs.getDocument({data, useWasm:false, wasmUrl, cMapUrl, cMapPacked:true,
   ↓                    standardFontDataUrl, iccUrl, isEvalSupported:false, enableScripting:false})
[PDF.js 모듈 워커]  chrome.runtime.getURL("pdfjs/pdf.worker.min.mjs") — 확장 출처 안
   ↓  cmaps, standard_fonts, iccs, wasm/*_nowasm_fallback.js 를 확장 URL에서 읽음
   ↓  (데이터는 네트워크로 나가지 않는다 — I1)
[viewer.js]  page.render({canvasContext, viewport}) → 캔버스
   ↓  화면 맞춤: s = min(vw/pageW, vh/pageH), devicePixelRatio 반영, 크기 변경 시 디바운스 재렌더
   ↓  현재 쪽만 렌더하고 다음 쪽은 미리 렌더(300쪽 문서 대비)
[화면]  #page-indicator "3 / 12", 키 →←↑↓ Space PageUp PageDown Home End, F 전체화면, 다른 파일 선택
```

- `PasswordException`은 "암호가 걸린 PDF는 이 버전에서 열 수 없습니다"로, 손상 파일은 `InvalidPDFException` 메시지를 우리 문구로 바꿔 보여 준다. 두 경우 모두 "다른 파일 선택" 버튼을 낸다.
- 뷰어는 `chrome.runtime`을 쓰지 않아도 되고 SW와 통신하지 않는다. 팝업이 `chrome.tabs.create`로 여는 것이 전부다.
- 한계: JBIG2와 qcms(ICC) 경로, cMap과 표준 폰트 로딩은 S6에서 측정하지 않았다(D7).

---

## 5. 로드맵 변경 제안

### 5.1 판단 요약

| 작업 | 판단 | 이유 |
|---|---|---|
| `spike-platform` | 변경 없음 | 완료됨 |
| `heavy-design` | 변경 없음 | 계획 문서 병합 범위는 오케스트레이터 판단(아래 5.4) |
| **`scaffold`** | **변경** | 매니페스트 `action` 포함, pdfjs 선별 복사(D7), 빌드 산출물 테스트(D7, D9), 하네스 범위 확정(D12) |
| `convention-parser` | 변경 없음 | 파서 E2E는 확장 없이 `bundleForPage`로 돈다. `scaffold`가 그 헬퍼를 제공하는 점만 의존한다(`dependsOn: scaffold` 유지). |
| **`present-runtime`** | **변경** | 명령 수신 프로토콜 때문에 `src/shared/messages.ts`를 먼저 만든다. |
| `print-export` | 변경 없음 | `prepare`와 `cleanup`은 `src/content/print` 안이고, 하네스는 `scaffold`가 제공한다. |
| **`pdf-viewer`** | **변경** | D6로 `?file=` 삭제, PDF 고정 파일 추가 |
| `presenter-view` | 변경 없음 | `messages.ts`는 이미 `writeScope`에 있고, 순서상 `present-runtime` 뒤이므로 충돌하지 않는다. |
| **`entry-wiring`** | **변경** | D12의 `inject-failure` 단위 테스트와 `messages.ts` 확장 |
| **`ux-signoff`** | **변경** | 문구와 시각 요소가 `present.css` 한 파일이 아니라 모듈 전체에 있다. |
| `package-build` | 변경 없음(검증 내용만 보강) | `package-contents` 단언에 D7 항목을 추가하는 것은 같은 파일 안의 변경 |
| `store-listing`, `release-signoff`, `final-review` | 변경 없음 | 3장의 사유 초안을 입력으로 쓴다 |

`dependsOn` 변경은 없다. D5와 D6의 영향(`file:///*` 미포함)으로는 `entry-wiring`, `pdf-viewer`, 매니페스트 정책 테스트의 `dependsOn`이 아니라 범위(`writeScope`)와 검증 내용만 달라진다. S4(전체화면은 `F` 키)는 `present-runtime`과 `pdf-viewer`의 요구사항 문구에 이미 "전체화면"이 있어서 작업 범위는 바뀌지 않고, 테스트 계약만 D12대로 바꾼다. D12의 `installExtension` 기반 헬퍼는 `scaffold` 범위에 들어간다.

### 5.2 `goal replan --tasks`에 넣을 JSON (바뀌는 작업만)

```json
[
  {"id":"scaffold","title":"확장 골격: npm/TS/esbuild 빌드(entry 규칙, 콘텐츠 CSS 텍스트 import), 최종 형태 매니페스트(action은 팝업 없이, commands 제외), 서비스 워커 뼈대, pdfjs 자산 선별 복사(원본 바이트 동일, .wasm·sandbox·quickjs 제외), 매니페스트 정책과 빌드 산출물 테스트, installExtension 기반 Puppeteer E2E 하네스(launch, activate, injectAndSend, bundleForPage, makePdf)","route":"heavy","dependsOn":["heavy-design"],"writeScope":["package.json","package-lock.json","tsconfig.json",".gitignore",".npmrc","scripts/build.mjs","src/manifest.json","src/background","src/icons","tests/unit/manifest-policy.test.ts","tests/unit/build-output.test.ts","tests/e2e/helpers","tests/e2e/load.test.ts"],"requiredEvidence":["moduleAcceptance","surfaceIntegration"]},
  {"id":"present-runtime","title":"발표 런타임: 슬라이드 확대·축소, 키 이동, 단계 표시, 전환, 해시 동기화, Shadow DOM HUD, data-podium-* 속성과 style 요소만으로 추가하고 종료 시 원복, 명령 수신(podium/present)과 messages.ts 정의","route":"heavy","dependsOn":["convention-parser"],"writeScope":["src/content/present","src/shared/navigation.ts","src/shared/messages.ts","tests/unit/navigation.test.ts","tests/e2e/present.test.ts"],"requiredEvidence":["moduleAcceptance","surfaceIntegration"]},
  {"id":"pdf-viewer","title":"PDF 슬라이드 뷰어: 파일 선택, 드롭, 화면 맞춤 한 쪽 보기, 키 이동, 전체화면(F 키), 오류 처리(암호, 손상, 0바이트, 비PDF). ?file= 열기와 file:///* 권한은 쓰지 않는다(D5, D6)","route":"heavy","dependsOn":["scaffold"],"writeScope":["src/viewer","tests/e2e/viewer.test.ts","tests/fixtures/pdf"],"requiredEvidence":["moduleAcceptance","surfaceIntegration"]},
  {"id":"entry-wiring","title":"진입점 연결: 팝업 3개 동작(PDF 보기는 뷰어 탭 열기), commands 단축키, 파일 URL 액세스 안내 페이지, 주입 실패 분류와 안내(inject-failure)","route":"heavy","dependsOn":["present-runtime","print-export","pdf-viewer","presenter-view"],"writeScope":["src/background","src/popup","src/onboarding","src/manifest.json","src/shared/messages.ts","tests/unit/inject-failure.test.ts","tests/e2e/entry.test.ts"],"requiredEvidence":["moduleAcceptance","surfaceIntegration"]},
  {"id":"ux-signoff","title":"사람 판정: 데모 덱으로 발표 가독성, 전환 느낌, 안내 문구 승인 및 피드백 반영","route":"heavy","approvalGate":true,"dependsOn":["entry-wiring"],"writeScope":["docs/review/ux-signoff.md","examples/demo-deck.html","src/content/present","src/viewer","src/popup","src/onboarding"],"requiredEvidence":["moduleAcceptance","surfaceIntegration"]}
]
```

### 5.3 바뀌는 검증 명령 (JSON에는 검증 필드가 없으므로 별도 기록)

| 작업 | 항목 | 현재 | 변경 |
|---|---|---|---|
| `scaffold` | 모듈 수용 | `node --test tests/unit/manifest-policy.test.ts` | `npm run build && node --test tests/unit/manifest-policy.test.ts tests/unit/build-output.test.ts` |
| `scaffold` | `Tests:` 문구 | `unit manifest-policy X/X pass; e2e load 1/1 pass` | `unit manifest-policy+build-output X/X pass; e2e load 1/1 pass` |
| `entry-wiring` | 모듈 수용 | `node --test tests/unit/manifest-policy.test.ts` | `node --test tests/unit/manifest-policy.test.ts tests/unit/inject-failure.test.ts` |
| `entry-wiring` | `Tests:` 문구 | `unit manifest-policy X/X; e2e entry Y/Y` | `unit manifest-policy+inject-failure X/X; e2e entry Y/Y` |

그 밖의 검증 명령은 그대로다. `manifest-policy`는 `dist`가 아니라 `src/manifest.json`을 직접 읽어 빌드 없이 돌 수 있게 한다. `build-output`은 `dist/manifest.json`이 `src/manifest.json`과 같고, `dist/pdfjs`에 `.wasm`, `pdf.sandbox*`, `quickjs*`, `.map`이 없으며, `pdf.min.mjs`와 `pdf.worker.min.mjs`가 `node_modules` 원본과 sha256이 같은지 검사한다. `manifest-policy`의 최초 실패(red)는 `src/manifest.json` 없음(ENOENT)으로 바뀐다.

`package-contents`(`package-build`)에는 `unzip -l` 단언을 더한다: `.wasm` 없음, `pdfjs/wasm/*_nowasm_fallback.js`와 `LICENSE_*` 있음, `THIRD_PARTY_NOTICES.md` 있음. `no-remote-code` 정적 검사는 우리 코드(`dist`에서 `pdfjs/` 제외)만 훑고, `pdfjs/`는 해시 일치로 대신한다. PDF.js 안에는 문서 링크용 `https://` 문자열이 있어 같은 검사를 적용하면 오탐이 난다. 음성 fixture로 탐지기를 먼저 검증하는 규칙은 그대로다.

### 5.4 참고 (JSON에 넣지 않음)

- 이 문서 전체를 계획서 `## Heavy Design`에 그대로 병합하면 계획서가 커진다. 요약은 계획서에, 전문은 `docs/design/podium-design.md`에 두려면 `heavy-design`의 `writeScope`에 `docs/design`을 더해야 한다. 이미 진행 중인 작업이라 `replan`으로 바꿀 수 있는지 불확실하므로 JSON에서는 뺐다. 오케스트레이터가 판단한다.
- 병렬 작업(`present-runtime`, `print-export`, `pdf-viewer`)이 `tests/e2e/helpers`를 동시에 고치지 않도록 `scaffold`가 하네스를 완결해서 넘긴다. 각 작업이 헬퍼를 더해야 하면 `tests/e2e/helpers/<작업명>.ts` 새 파일로만 더한다(이 경우 해당 작업의 `writeScope`에 파일 경로를 추가한다).
- 병렬 작업 세 개는 `src/shared/*`에 새 파일을 만들지 않는다. 공유 헬퍼는 `convention.ts`(`convention-parser`)와 `navigation.ts`, `messages.ts`(`present-runtime`)뿐이다.

---

## 6. 사용자에게 물어야 하는 항목

두 건이다. 둘 다 구현을 막지 않는다. 답이 없으면 권장안으로 진행한다.

**Q1. 현재 PDF 탭에서 Podium 버튼으로 바로 여는 기능을 v1에서 포기해도 되는가**
- 배경: 이 기능은 `host_permissions: ["file:///*"]`를 더해야만 동작한다(S2). 그 권한은 설치 경고는 없지만 스토어 심사 영향이 미확인이다.
- 권장안: 포기한다. v1은 호스트 권한이 없는 상태로 제출하고, 뷰어는 파일 선택과 드롭만 지원한다. 사용자는 PDF를 한 번 더 고르거나 끌어다 놓아야 한다. 이 불편이 크다는 피드백이 오면 v1.1에서 `optional_host_permissions`나 `file:///*`를 검토한다.
- 되돌리기: 권한 추가는 코드로는 쉽지만 재심사가 필요하다. 한 번 넣은 권한을 뺄 때는 문제가 없다.

**Q2. v1의 UI와 스토어 등록 언어를 한국어 단일로 해도 되는가**
- 배경: `_locales`를 쓰지 않으면 매니페스트 `description`과 모든 UI가 한국어뿐이다. 스토어 공개 목표라서 한국어 사용자만 대상으로 하는 것이 맞는지가 취향과 시장 판단에 달려 있다.
- 권장안: v1은 한국어 단일로 간다. 문자열은 모듈별 `strings.ts`에 모아 두어 영어 추가 비용을 낮춘다. 스토어 설명과 권한 사유의 영어 초안은 `store-listing`에서 함께 만들어 두고(3장에 영어 초안 포함), 게시 언어는 `release-signoff`에서 정한다.
- 되돌리기: 영어 UI 추가는 `_locales` 도입과 문자열 이전이 필요해 작지 않지만 가능하다.

A9의 개인정보 처리방침 호스팅 URL과 Podium 자체 라이선스는 계획대로 `release-signoff`에서 받으므로 지금 묻지 않는다. 프로젝트 이름은 A4대로 제출 시 중복 여부를 확인한다.

---

## 7. 계획 리뷰어가 확인해야 할 사항

### 7.1 구현 전에 해소되어야 하는 가정

1. **Chrome 158 정식판과 Chrome for Testing 157의 차이.** 모든 측정이 157(CfT)에서 나왔다. 사용자의 정식판은 158이다. 사람 확인 항목 1번이 이 차이를 덮는지 확인한다.
2. **토글 OFF 동작.** `activeTab`이 `file://`에서 토글 없이는 부여되지 않는다는 것(A7)과, 그때 `tab.url`을 읽을 수 없어 원인을 구분하지 못한다는 추론은 모두 Chromium 소스 읽기에 기댄다. 측정은 없다. 설계는 `isAllowedFileSchemeAccess()` + 오류 문자열 + 두 가지 안내 병기로 이 불확실성을 흡수한다. 이 방식이 충분한지, 오류 문자열이 Chrome 버전마다 달라질 가능성을 허용하는지 판단이 필요하다.
3. **`'wasm-unsafe-eval'`과 `file:///*`의 스토어 심사 영향.** 설계는 둘 다 쓰지 않는 쪽으로 불확실성을 피했다. 되돌릴 조건(색 문제, Q1)이 문서에 있는지, 되돌릴 때 필요한 테스트 변경이 3장에 정리됐는지 확인한다.
4. **`minimum_chrome_version: "145"`.** 근거는 pdfjs 번들 grep(폴리필 없음)과 MDN BCD(Chrome 145)이고, 145에서 실제 동작은 확인하지 못했다. 스파이크는 157이다. 이 값이 `pdfjs-dist` 버전 고정과 묶여 있다는 점과, Chrome 145 미만 사용자를 배제하는 것이 수용 가능한지 확인한다. `legacy/` 빌드로 낮출 수는 있으나 미측정이다.
5. **TS 7과 `erasableSyntaxOnly`.** 지원 여부는 추정이다. `scaffold`의 첫 단계에서 확인하고, 안 되면 대안 버전과 기록 방식을 합의한다. `puppeteer@25.18.1`의 공개일이 2주 규칙을 만족하는지도 `scaffold`가 확인한다.
6. **서비스 워커 경유 주입의 측정 공백.** S3은 팝업에서 직접 주입한 것만 측정했다. 팝업을 연 뒤 SW가 주입하는 경로와, `action.onClicked`에 리스너가 없을 때 `activeTab`이 부여되는지는 미측정이다. `scaffold`의 `load.test.ts`와 `entry-wiring` E2E에서 확인하고, 실패 시 팝업 직접 주입으로 되돌린다는 폴백이 충분한지 본다.
7. **인쇄 E2E 우회.** 확장을 띄운 headful 브라우저에서 `page.pdf`가 안 된다는 것은 추정이다. 새 headless에서 확장이 로드되는지도 미측정이다. 설계의 우회(`prepare` → `outerHTML` 저장 → headless에서 `page.pdf`)가 인쇄 결과를 충분히 대표하는지(특히 `<style>` 요소만 복제되고 격리 세계 상태는 복제되지 않는 점) 본다.
8. **S4 해석.** 액션 클릭 뒤 `requestFullscreen()` 실패는 측정됐다. `F` 키 입력에서 성공한다는 것은 제스처 규칙에서 온 추정이고, 같은 환경에서 대조군은 실행마다 달랐다. 기본 테스트가 전체화면 성공을 단언하지 않고 사람 확인으로 넘기는 것에 동의하는지 확인한다.
9. **발표 레이아웃의 실제 덱 호환성.** 조상 중화와 `position:fixed` 방식은 설계상 판단이고 측정이 없다. 어긋나면 최상위 레이어 방식이 대안이다. `ux-signoff` 전에 Claude Code가 만든 실제 덱 3종으로 확인하는 것이 작업 계획에 있는지 본다.

### 7.2 설계가 기대는 미확인 사실

1. **PDF.js 경로 중 미측정인 것**: JBIG2, qcms(ICC), cMap과 표준 폰트 로딩, `useWasm:false`와 `.wasm` 부재의 조합, `isEvalSupported:false`의 효과. 특히 Keynote와 macOS가 내보낸 PDF는 ICC 프로파일을 자주 쓰는데 qcms에는 JS 대체가 없다. 색이 어긋나면 D7을 되돌린다는 조건을 계획에 명시할지 판단한다.
2. **사용자 인쇄 대화상자.** S5는 `page.pdf` 경로다. 대화상자의 `@page size` 존중, `print-color-adjust:exact`, 배율과 여백 변경은 측정되지 않았다. `video`, `iframe`, `canvas`의 인쇄 결과도 같다.
3. **`tabs.connect`와 `tabs.sendMessage`에 `tabs` 권한이 필요 없다는 것**, `chrome.tabs.create`로 `chrome://extensions/?id=` 열기, `windows.create` 팝업 창. 모두 문서 지식이며 이 환경에서 측정하지 않았다. `presenter.test.ts`와 `entry.test.ts`에서 권한 추가 없이 되는지 확인해야 한다.
4. **로컬 http(s) 덱의 `activeTab` 주입.** 호스트 권한 없이 되는 것은 문서 지식이고 이 환경에서는 `file://`만 측정했다.
5. **스토어 정책**: 수집 데이터가 없을 때 개인정보 처리방침 URL이 필수인지, PDF.js 코드량이 심사 시간에 미치는 영향, 단일 목적 문구의 적정성, `Podium` 이름 중복은 모두 미확인이다. 단일 목적 문구가 세 기능을 "슬라이드 발표"로 충분히 묶는지는 사람의 판단이 필요하다.
6. **확장 재로드 중 상태.** 토글을 바꾸면 확장이 다시 로드되고 콘텐츠 스크립트가 고아가 된다는 것은 PDF.js 주석 기반 지식이다. 설계는 새로고침 안내로 처리하지만, 고아 상태에서 남은 `data-podium-*` 속성을 정리하는 흐름은 없다. 이를 v1에서 허용하는지 본다.
7. **규약 이름의 외부 도구와의 유사성**은 일반 지식이다. 다른 도구용 덱이 일부 속성만으로 부분 동작할 때 경고가 사용자에게 혼란을 주지 않는지 확인한다.
8. **E2E는 디스플레이가 있는 로컬 환경 전제**이고 CI 실행은 측정되지 않았다. v1 완료 기준에 CI가 포함되지 않는다는 점을 확인한다.

---

### Critical Files for Implementation

- /Users/munbeom/SideProjects/podium/docs/plan/podium-extension.md
- /Users/munbeom/SideProjects/podium/docs/research/triage-report.md
- /Users/munbeom/SideProjects/podium/docs/research/platform-spike.md
- /Users/munbeom/SideProjects/podium/spikes/platform/run.mjs
- /Users/munbeom/SideProjects/podium/spikes/platform/ext/pdfjs-viewer/viewer.mjs

LEARNINGS: pdfjs-dist 현대 빌드는 `getOrInsertComputed`(Chrome 145)를 폴리필 없이 써서 `minimum_chrome_version`이 145가 되고 `.wasm`을 빼면 qcms에는 JS 대체가 없으니, 다음 설계에서는 스파이크 질문에 최소 Chrome 버전과 ICC 경로를 넣는 것이 좋다.