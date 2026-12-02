# 최종 독립 리뷰 (`final-review`)

- 리뷰 일자: 2026-12-02
- 리뷰어 모델 ID: `claude-opus-5-5` (effort는 이 세션에서 확인할 수 없어 unreported)
- 방식: 읽기 전용. 계획서와 보고서의 "통과했다"는 문장은 근거로 쓰지 않았고, 코드, 테스트, 산출물을 직접 읽고 실행한 결과만 사실로 적었다. 이 파일 말고는 저장소의 추적 파일을 바꾸지 않았다. 다만 허용된 `npm run package`가 무시 대상 산출물인 `release/podium-1.0.0.zip`과 `dist/`를 다시 만들었다(6장).

## 1. 판정 요약

**조건부로 인정한다.** 세 기능(규약 HTML 발표, 인쇄 창 방식 PDF 내보내기, PDF 뷰어)과 사용자의 확정 결정(LLM 호출 없음, 외부 전송과 저장 없음, 원격 코드 없음, 권한 `activeTab`과 `scripting`만, 속성 없이도 동작)은 코드와 테스트에서 직접 확인했고, 제출용 ZIP은 매니페스트, 아이콘, 원격 코드, 소스맵, `.wasm` 기준을 모두 만족했다. 스토어 제출을 막을 결함은 찾지 못했다. 조건은 세 가지다. (1) 리뷰 시작 시점의 `release/podium-1.0.0.zip`은 사용자가 승인하기 전의 첫 아이콘을 담고 있었고 계획서는 그 해시를 "현재 값"으로 적고 있었다. 내가 다시 만든 ZIP(sha256 `7ae56f9496875b023af9d553be140f57f8df429e85eebeace96c19e2cfa90d38`)을 기준으로 오케스트레이터가 E2E 80개와 `npm run package:verify`를 실행해 통과를 확인하고 이 해시를 기록해야 한다. (2) 이름 `Podium`의 상표와 스토어 이름 충돌은 확인하지 못했으므로 사용자가 제출 전에 확인한다. (3) 아래 `권장` 항목(스크린샷 속 과장 문구, 결정 뒤에 낡은 스토어 문서, 저장 API 회귀 테스트 부재)은 고칠지 사용자가 정한다.

## 2. 결함 표

| 번호 | 심각도 | 위치 | 근거 | 제안 |
|---|---|---|---|---|
| 1 | 권장 | `docs/plan/podium-extension.md:302`, `:300` | 계획서는 `2fa57492…`를 "현재 값"이라 적었다. 리뷰 시작 때 디스크의 ZIP 해시가 이 값이었고, 그 안의 `icons/icon-128.png` sha256은 `0d0eef92…`로 첫 커밋 `35e48a8`의 아이콘과 같았으며 승인된 현재 아이콘(`8232e27e…`)과 달랐다. ZIP 시각은 15:10이고 아이콘 커밋은 16:15~16:18이다. 내가 `npm run package`를 두 번 실행한 결과는 둘 다 `7ae56f94…`, 2,272,568 B, 219개 항목, 압축 전 4,358,271 B였고 ZIP 안 아이콘은 `src/icons`와 같았다. | 계획서에 현재 기준 한 줄을 더하고 `25ffedb4…`와 `2fa57492…`에 "대체됨"을 적는다. 오케스트레이터의 최종 `package:verify` 뒤 해시가 같은지 확인한다(시간대가 다르면 달라질 수 있다, 후속 항목 N). |
| 2 | 권장 | `examples/demo-deck.html:121`, 그 화면인 `store/screenshots/01-present.png` | 스토어 스크린샷 1번에 "어떤 PDF든 한 쪽씩 화면 가득 발표 슬라이드처럼 보여 줍니다"가 보인다. 암호 PDF는 열 수 없고(`src/viewer/strings.ts:13`), 다른 프로그램이 만든 PDF는 사람이 확인하지 않았다(`docs/store/listing.md:56`). 검증하지 않은 호환성 주장이다. 심사 거절 위험은 낮다고 본다. | 문구를 "고른 PDF 파일을 한 쪽씩 화면 가득 보여 줍니다"처럼 바꾸고 `node scripts/screenshots.mjs`로 다시 만든 뒤 사용자가 스크린샷을 다시 승인한다. 그대로 두려면 그 판단을 기록한다. |
| 3 | 권장 | `docs/store/permissions.md:50-52`, `:79`; `docs/store/listing.md:3`, `:106`; `docs/store/open-items.md:20-22`, `:25-27`; `docs/store/release-checklist.md:45-46`; `README.md:67`; `store/icon-notes.md:7`, `:22` | 사용자 결정 뒤에 낡은 문장이 남았다. 데이터 공개를 "정하지 않았다"(permissions), 게시 언어를 "release-signoff에서 정한다"(listing), Liberation 글꼴과 아이콘, 스크린샷, 문구를 "확인할 항목"으로 둠(open-items), 저장소 생성과 자리표시자 교체를 "제출 직전에 할 일"로 둠(release-checklist), 처리방침을 "초안"이라 부름(README), 아이콘을 "남색 타일과 주황 막대"로 설명함(icon-notes, 현재 아이콘은 파랑에서 보라 타일과 분홍 막대이고 같은 파일 9행과도 어긋난다). 제출 화면을 채울 때 사용자가 헷갈릴 수 있다. | 각 문장을 `docs/store/release-checklist.md`의 결정과 현재 아이콘에 맞게 고친다. 문서만 바뀌므로 코드와 ZIP에는 영향이 없다. |
| 4 | 권장 | `src/manifest.json:3`, 계획서 A4(`docs/plan/podium-extension.md:36`) | 이름 `Podium`의 스토어 중복과 상표 충돌은 "제출 시 확인한다"로 남아 있고 아무도 확인하지 않았다. 일반 지식으로는 같은 이름을 쓰는 상용 소프트웨어 회사가 있는 것으로 알고 있으나 네트워크를 쓰지 않아 확인하지 못했다. | 제출 전에 사용자가 스토어 검색과 상표 검색을 한다. 충돌이 걱정되면 `Podium Slides`처럼 구별되는 이름을 고려한다(매니페스트 `name`은 업로드 뒤 대시보드에서 못 바꾸므로 새 버전이 필요하다). |
| 5 | 권장 | `tests/unit/no-remote-code.test.ts:33-48`(규칙 목록), 테스트 부재 | 처리방침의 "저장하지 않음, localStorage와 IndexedDB를 쓰지 않음"(`docs/store/privacy-policy.md:35`)을 지키는 자동 테스트가 없다. `localStorage`와 `indexedDB`는 `storage` 권한 없이 쓸 수 있어 `manifest-policy`로도 잡히지 않는다. 지금 ZIP의 우리 코드와 pdf.js에는 `chrome.storage`, `localStorage`, `sessionStorage`, `indexedDB`, `document.cookie`, `caches.`가 0건임을 직접 확인했다. | 저장 API 탐지 규칙과 음성 fixture를 더한다. 테스트 계약 변경이므로 계획서에 기록한다. |
| 6 | 권장 | `docs/plan/podium-extension.md:302` | 공개 저장소의 계획서에 개인 정보를 찾을 때 쓴 검색어 목록이 그대로 있고, 그중 하나는 저장소의 다른 곳에 나오지 않는 회사 이름이다. 검색어로 쓰인 맥락상 소유자와 관련된 이름일 수 있다(의미는 확인하지 않았다). | 일반 표현으로 바꾼다. 첫 커밋부터 이력에 있으므로 이력에서 지우려면 이력 재작성이 필요하고 그 판단은 사용자가 한다. |
| 7 | 참고 | `docs/research/platform-spike.md:18`, `docs/research/triage-report.md:404`, `docs/_config.yml` | 이미 알려진 사용자 경로 외에 macOS 사용자별 임시 폴더 식별자(`/var/folders/...` 형태)와 로컬 플러그인 캐시 경로가 있다. Pages가 `/docs`를 게시하므로 GitHub Pages 기본 플러그인 설정이라면 이 문서들도 웹 페이지로 공개될 수 있다(네트워크 금지로 확인하지 못함). | 필요하면 일반화한다. |
| 8 | 참고 | `docs/store/privacy-policy.md:35`, `:84` | "발표 경과 시간 같은 값은 … 창을 닫으면 사라집니다"는 부정확하다. 시작 시각은 발표 탭의 콘텐츠 스크립트에 있고(`src/content/present/session.ts:258`) 발표자 창을 닫았다 다시 열어도 이어진다(설계 D4). 개인정보상 문제는 아니다. | "발표를 끝내거나 탭을 닫으면 사라집니다"로 고친다. 처리방침을 고치면 시행일 갱신 여부도 정한다. |
| 9 | 참고 | `src/content/print/session.ts:50-57`, `:80-88` | 인쇄 준비가 `loading="lazy"` 이미지를 `eager`로 바꾸고 `decode()`를 기다리므로, 페이지가 원래 스크롤해야 받던 이미지를 페이지 자신의 주소에서 미리 받는다. Podium이 정보를 보내는 것은 아니어서 처리방침과 모순은 아니다. | 원하면 처리방침 3절에 "인쇄 전에 페이지가 원래 불러오는 이미지를 미리 불러올 수 있다"를 한 문장 더한다. |
| 10 | 참고 | `README.md:50`, `:59` | "PDF 뷰어도 같은 키를 쓰되 단계와 발표자 창은 없다"와 표의 "종료 `Esc`"를 함께 읽으면 뷰어에도 종료 키가 있는 것처럼 읽힌다. 뷰어의 `Esc`는 전체화면 해제뿐이다(`src/viewer/viewer-logic.ts:59`). | "뷰어에는 종료 키가 없다"를 더한다. |
| 11 | 참고 | `docs/store/listing.md:50-57` 대 `README.md:78-81` | 상세 설명의 "알려진 한계"는 외부 PDF 미확인만 적고, README에 있는 "실제 덱 미확인", "토글 OFF 안내 미확인", 후속 항목 H와 I는 적지 않았다. 설명에 이와 반대되는 주장은 없으므로 사실과 어긋나지는 않는다. | 사용자가 설명에 넣을지 정한다. |
| 12 | 참고 | `tests/unit/store-assets.test.ts:28`, `:140-146` | 자리표시자 허용 목록 다섯 개가 남았지만 자리표시자를 모두 치웠고 `open-items.md`에서도 빠져 지금은 사실상 "자리표시자 없음"을 단언한다. 이메일과 홈 경로 검사는 스토어 문서만 보고 `docs/plan`, `docs/research`를 보지 않아 결함 6, 7을 잡지 못했다. | 허용 목록을 비우고, 이메일과 홈 경로 검사를 추적 파일 전체(명시한 예외 제외)로 넓힌다. 둘 다 계약 변경이다. |
| 13 | 참고 | 중복 구현 | `isAllowedRequest`가 E2E 네 파일에 따로 있고 뜻도 조금 다르다(`tests/e2e/entry.test.ts:95`, `viewer.test.ts:37`, `presenter.test.ts:74`, `present.test.ts:87`). 매니페스트 키 정책이 거부 목록(`tests/unit/manifest-policy.test.ts:17-28`)과 허용 목록(`tests/package/package-contents.test.ts:16-27`) 두 가지로 있다. 아이콘 존재 확인이 네 테스트에 있다. `CONTEXT_INVALIDATED`(`src/background/inject-failure.ts:16`, `src/content/present/session.ts:35`), `isEditableTarget`, `toggleFullscreen`, 키 해석기(후속 항목 C)는 두 번씩이다. 소스의 `byId`와 `applyStrings`는 네 번이다(후속 항목 J). | Rule of Three를 넘은 것(J, `isAllowedRequest`)은 다음 버전에서 공통화한다. 매니페스트 정책은 허용 목록 하나로 모으는 편이 낫다. |
| 14 | 참고 | 저장소 루트 | 설계 D9의 `.npmrc`(`save-exact=true`)는 커밋하지 않았다. `package.json`이 정확한 버전을 쓰므로 영향은 새로 의존성을 추가할 때뿐이다. | 사용자가 내용을 확인한 뒤 추가 여부를 정한다. |

## 3. 항목별 결론

### 3.1 요구사항 대조

- **확인한 것**: 발표는 `src/content/present/`(세션, 키, HUD, 발표자 연결)와 `src/presenter/`가 맡고, PDF 내보내기는 `src/content/print/`가 `@page`와 쪽 나눔을 넣은 뒤 `window.print()`를 부른다(`src/content/print/print.entry.ts:13`). PDF 보기는 `src/viewer/`가 파일 선택과 끌어다 놓기로만 연다(`viewer.entry.ts:310-322`, URL 파라미터를 읽지 않음). 단위 테스트 102개를 직접 실행해 모두 통과했고, E2E 선언 수는 정적으로 세어 80개(entry 9, load 1, parser 18, present 19, presenter 11, print 14, viewer 8)로 계획서 숫자와 같다(E2E는 실행하지 않음).
- **속성 없이 동작**: `tests/fixtures/decks/minimal.html`에는 `data-` 속성이 0개이고, `tests/package/package-load.test.ts:13`이 이 덱으로 ZIP 설치 후 발표를 시작한다.
- **LLM과 외부 통신 없음**: `src`에서 `anthropic`, `openai`, `api.`, `pptx`, `upload`, `cloud`를 찾았으나 0건이었다. 사용하는 `chrome.*` API는 `scripting.executeScript` 한 곳, `tabs.create/query/sendMessage/connect`, `windows.create/update/getCurrent`, `action.setBadgeText/setTitle`, `commands.onCommand`, `runtime.*`, `extension.isAllowedFileSchemeAccess`뿐이며 모두 추가 권한이 필요 없다.
- **과한 것**: 요청 밖 기능(생성, PPTX, 편집, 클라우드)은 없다. 발표자 창, 온보딩, 단축키, HUD는 설계(D4, D10, Scope)에 있는 것이다.
- **설계와 다른 것**: `minimum_chrome_version` 145에서 147, 인쇄 E2E 우회 불필요, `isEvalSupported`와 `enableScripting` 무효, `data-podium-display`, `hidden-slide`, `@page`의 `!important`, `skipped` 필드, `presentation-active`의 `context-invalid` 매핑을 찾았고 모두 계획서 Evidence나 Learnings에 기록되어 있다. 기록되지 않은 차이는 찾지 못했다.

### 3.2 권한과 정책

- **매니페스트**: ZIP의 `manifest.json`은 `src/manifest.json`과 바이트가 같고(`cmp`), 키는 `manifest_version, name, version, description, minimum_chrome_version, icons, action, background, permissions, commands`뿐이며 `permissions`는 `["activeTab","scripting"]`이다. `host_permissions`, `content_scripts`, `web_accessible_resources`, `content_security_policy`, `externally_connectable`, `optional_*`는 없다.
- **ZIP 내용**: 219개 항목(우리 코드 21개, `pdfjs/` 198개). 확장자는 `bcmap`, `css`, `html`, `icc`, `js`, `json`, `md`, `mjs`, `pfb`, `png`, `ttf`와 `LICENSE*`뿐이고 `.wasm`, `.map`, `.ts`, `quickjs*`, `pdf.sandbox*`가 없다.
- **우리 코드(ZIP 안, `pdfjs/` 제외)**: `eval(`, `Function(`, `fetch(`, `XMLHttpRequest`, `WebSocket`, `sendBeacon`, `EventSource`, `importScripts`, `innerHTML`, `outerHTML`, `insertAdjacentHTML`, `document.write`, `javascript:`, `sourceMappingURL`이 0건이다. `http(s)://`는 `content/present/present.js`의 SVG 네임스페이스 하나뿐이고 `postMessage(` 두 건은 확장 포트(`chrome.runtime.Port`)다. HTML 네 개의 `<script>`는 모두 `type="module"` 외부 파일 하나씩이고 인라인 처리기가 없다.
- **pdf.js(ZIP 안)**: `eval(`과 `new Function(`이 0건이다(`new Function`처럼 보인 한 건은 `new FunctionBasedShading`). `fetch(`와 `XMLHttpRequest`는 URL로 문서를 열 때 쓰는 코드인데 뷰어는 `data`만 넘긴다(`viewer.entry.ts:75-85`). `http(s)://` 문자열은 문서 링크와 XML 네임스페이스다. 파일들이 `node_modules` 원본과 같다는 것은 `build-output` 테스트로 확인했다.
- **단일 목적과 권한 사유**: `permissions.md`의 `activeTab` 사유(팝업이나 단축키 때의 현재 탭 하나)는 팝업의 `tabs.query({active:true,currentWindow:true})`(`src/popup/popup.entry.ts:59`)와 단축키의 `tab.id`(`src/background/handle-command.ts:19`)로, `scripting` 사유(최상위 프레임, 패키지 파일만)는 `executeScript({ target: { tabId }, files: [file] })`(`src/background/run-mode.ts:39`)로 확인했다. `allFrames`, `func`, `insertCSS`, `registerContentScripts`는 쓰지 않는다. 사유 문구와 코드는 일치한다.

### 3.3 개인정보 처리방침과 설명의 사실성

- **반증 시도 결과**: "수집하지 않음, 전송하지 않음, 원격 코드 없음, 저장하지 않음, 쿠키와 저장소 미사용, PDF는 메모리에서만(`file.arrayBuffer()` 뒤 `getDocument({data})`), 인쇄 파일은 Chrome이 저장, 실행한 탭만 접근, 광고와 분석 도구 없음"은 모두 반증하지 못했다. 근거는 3.2의 검사와 저장 API 0건이다.
- **부정확하거나 과장된 것**: 경과 시간이 "창을 닫으면 사라진다"는 문장(결함 8), 스크린샷 속 "어떤 PDF든"(결함 2). 인쇄 준비가 페이지의 지연 이미지를 미리 받게 하는 점은 모순은 아니나 적혀 있지 않다(결함 9).
- **금지 표현과 검증하지 않은 주장**: 스토어 문서에서 `최고`, `공식`, `1위`, `100%`는 0건이다(단위 테스트로 확인). 성능 수치와 사용자 수 주장은 없다. 설명의 "Chrome 147 이상이 필요합니다"는 요구 조건 진술이며 147~156에서 동작을 시험했다는 주장은 아니다.
- **확인하지 못한 것**: 게시된 처리방침 페이지(`https://kim-munbeom.github.io/podium/store/privacy-policy.html`)의 응답과 내용, GitHub Issues가 열려 있는지는 네트워크를 쓰지 않아 확인하지 못했다.

### 3.4 증거의 일관성

- **맞는 것**: 단위 102개(store-listing 기록과 같음), `package-contents` 8개와 `package-load` 1개(package-build의 9/9와 같음), `store-assets` 11개, E2E 선언 80개, 추적 파일 161개, ZIP 219개 항목, 라이선스 파일 11개.
- **낡은 것**: ZIP 해시와 크기(결함 1). `package-build`의 "압축 전 4,353,004 B"와 store-listing 시점의 4,353,936 B는 아이콘 변경으로 지금 4,358,271 B다. 계획서 122행 "Plan review: pending"은 245행의 approve와 어긋난다. 98행 "Code checkpoint (이후 Heavy 작업): pending"은 `ux-signoff`, `release-signoff`(아이콘 PNG 교체 포함), `final-review`에 대해 채워지지 않았다. 323~324행의 "사람 승인은 아직 받지 않았다"는 303행의 승인 기록보다 뒤에 놓여 시간 순서가 헷갈린다. 328행 "`ux-signoff`는 … 시작하지 않는다"는 이미 끝난 일이다. 69행 "Rationale: triage 단계에서 읽고 갱신한다"는 갱신되지 않았다.
- **ZIP 시각**: `unzip -l`이 항목 시각을 `01-01-2000 09:00`으로 보여 준다. `scripts/package.mjs:14`가 UTC 자정으로 맞춘 시각이 로컬 시각(KST)으로 저장된 것이라 다른 시간대에서는 해시가 달라질 수 있다(후속 항목 N과 같은 내용이며, 계획서의 "UTC로 고정" 표현은 정확하지 않다).
- **Effective model 기록**: `heavy-design`과 계획 리뷰는 실제 effort가 없다. `release-signoff`의 저장소 생성, 처리방침 정리, 아이콘 세 차례 수정(324~327행)은 누가 어떤 모델로 했는지 적혀 있지 않다(커밋 트레일러는 `Claude Sonnet 5.5`다). spike는 모델 ID가 unreported다.
- **마감 항목**: 5장에 제안을 적었다.

### 3.5 미뤄 둔 항목

4장에 판정을 적었다.

### 3.6 공개 저장소 위생

- **확인한 것**: `git ls-files` 161개 이름에서 민감 파일로 보이는 이름은 보지 못했다(눈으로 확인). 모든 커밋에서 토큰 형태 문자열(`ghp_` 등 GitHub, npm, AWS, Slack, Google 키 형태, PEM 머리말, Bearer)은 0건이다. 이메일 형태 문자열은 HEAD의 추적 파일(잠금 파일 포함)에서 0건이다. 커밋 작성자와 커미터는 다섯 커밋 모두 GitHub noreply 주소다. 로컬 `master`와 `origin/master`는 `22b4bfe`로 같다.
- **알려진 것 외에 찾은 것**: 결함 6(회사 이름 검색어), 결함 7(임시 폴더 식별자, 플러그인 캐시 경로, Pages 게시 범위). `tests/unit/inject-failure.test.ts:15`의 `file:///Users/me/deck.html`은 예시 경로다.
- **보안 훅**: 추적 파일 이름에서 민감 파일 패턴을 찾으려던 명령 하나가 보안 훅에 막혔고 우회하지 않았다. 대신 파일 목록을 출력해 눈으로 확인했다. `.npmrc`는 열지 않았고 추적되지 않음(`git status`)만 확인했다.

### 3.7 테스트의 신뢰도

- **강한 것**: `no-remote-code`는 음성 fixture 16개를 먼저 잡는지 확인한 뒤에만 `dist` 검사를 믿고(`:124`), 허용 목록은 정확히 같은 SVG 네임스페이스 리터럴뿐이며 요청 규칙에서는 허용하지 않는다. `build-output`은 `pdfjs/` 전체를 원본 sha256과 비교한다. `package-contents`는 매니페스트를 허용 키 목록과 `deepEqual` 권한으로 단언한다. `store-assets`는 128 아이콘을 직접 디코드해 여백 알파를 센다. E2E는 페이지 요청을 기록해 확장 출처, `file:`, `data:`, `blob:` 밖 요청이 없음을 단언한다(`present.test.ts:106`, `:804`의 발표 중 요청 0건 포함).
- **약한 것**: `manifest-policy`의 권한 검사는 부분집합이라 빈 권한도 통과하지만 `package-contents`가 보완한다. `no-remote-code`는 `pdfjs/`를 원본과 같다는 이유로 검사하지 않는데, 이것은 "수정하지 않은 업스트림"의 증명이지 "원격 코드 없음"의 증명은 아니다(내 검사로 pdf.js에 eval 계열이 없음은 확인했다). 저장 API 회귀 테스트가 없다(결함 5). 배지 갱신 함수 `showCommandResult`는 단위 테스트가 없다(결함 I의 위치). E2E 네트워크 기록은 페이지 요청만 보고 서비스 워커 요청은 보지 않는다(정적 검사가 서비스 워커 코드를 덮는다).
- **구현 복사 단언**: 찾지 못했다. 테스트는 상수와 기대값을 따로 적는다.
- **중복**: 결함 13.

### 3.8 스토어 제출 준비 상태

| 요건(조사 문서의 "확인됨") | 직접 측정한 값 | 결과 |
|---|---|---|
| 아이콘 128×128 PNG, 그림 96×96, 사방 16px 투명 | ZIP 안 `icons/icon-128.png`: 128×128 RGBA, 알파가 0이 아닌 화소의 경계 상자 x 16~111, y 16~111(96×96) | 만족 |
| 스크린샷 1~5장, 1280×800 | 다섯 장 모두 `PNG image data, 1280 x 800, 8-bit/color RGB` | 만족 |
| 매니페스트 `description` 132자 이하 | 62자(UTF-8 136바이트) | 만족 |
| ZIP 구성 | 최상위 `manifest.json`, 매니페스트가 가리키는 서비스 워커, 팝업, 아이콘 모두 있음, 금지 파일 없음 | 만족 |

- 다섯 장의 스크린샷을 눈으로 보았다. 사용자 이름, 경로, 확장 ID는 보이지 않았다. 1번에 결함 2의 문구가 있다. 5번은 토글이 켜진 상태를 보여 주는데 스토어 설치 기본값은 꺼짐이다(사실과 모순은 아니다).
- "알려진 한계"의 반영: 외부 PDF 미확인은 설명에 있다. 실제 Claude Code 덱 미확인과 토글 OFF 안내 미확인은 README에만 있고 설명에는 없다(결함 11). 실제 인쇄 대화상자는 사용자가 데모 덱을 PDF로 내보내 확인했으므로(`docs/review/ux-signoff.md:10`) 데모 덱 범위에서는 사람이 확인한 것이다.

### 3.9 놓친 위험

- 이름과 상표(결함 4).
- 단일 목적: 세 기능을 "슬라이드 발표 도구"로 묶은 설명은 기능과 맞는다. 임의의 PDF 보기가 단일 목적에서 벗어난다고 볼 여지는 있으나 낮다고 본다(판단이며 확인한 사실은 아니다).
- 데이터 공개를 "수집 없음"으로 체크한 결정의 거절 위험은 조사 문서와 `permissions.md`에 이미 적혀 있고, 거절되면 선택지 B로 다시 제출한다는 계획이 있다.
- 설명의 "Claude Code" 언급은 사실 진술이고 제휴를 주장하지 않는다. 위험은 낮다고 본다.
- `minimum_chrome_version: "147"`은 `tests/unit/manifest-policy.test.ts:30-57` 주석의 도출 근거와 맞고, 실제 동작은 Chrome for Testing 157과 정식판 158에서만 확인되었다.
- 라이선스: `THIRD_PARTY_NOTICES.md`가 ZIP에 있고 ZIP 안 라이선스 파일 11개 원문을 모두 담는다(테스트 통과). Podium 자체 MIT 전문은 ZIP에 없으나 저작권자 본인 배포라 필수는 아니다.
- 설치 실패를 일으킬 매니페스트 문제는 찾지 못했다. `package-load`(ZIP 설치 후 발표)는 창을 띄우므로 실행하지 않았다.

## 4. 미뤄 둔 항목 판정

| 항목 | 판정 | 이유 |
|---|---|---|
| H: 인쇄 중 `hidden-slide` 경고가 팝업이 닫히면 안 보임 | 스토어 제출 뒤로 미뤄도 된다 | `startPrint`가 `window.print()` 뒤에 응답하므로(`src/content/print/start.ts:10-17`) 인쇄 창이 팝업을 닫으면 경고가 사라진다. 경고는 정보성이고 숨긴 슬라이드는 인쇄 미리보기에 그대로 보이므로 사용자 피해가 작다. README(`:78`)와 규약 문서(9.1)에 사실대로 적혀 있다. 심사 거절 위험은 없다. 고치려면 응답 시점을 바꾸는 설계 결정과 인쇄 E2E 재검증이 필요해 지금 고치는 위험이 이득보다 크다. |
| I: 단축키 실패 배지 `!`가 팝업 성공 뒤에도 남음 | 스토어 제출 뒤로 미뤄도 된다 | 배지는 `showCommandResult`(`src/background/handle-command.ts:40-45`)만 지우고 팝업 경로(`src/background/run-mode.ts:87-91`)는 지우지 않는다. 낡은 `!`와 툴팁이 혼란을 줄 수 있으나 기능은 정상이며 README(`:80`)에 적혀 있다. 거절 위험은 없다. 수정은 몇 줄로 작지만, 지금 코드를 바꾸면 ZIP 해시와 E2E 증거를 다시 만들어야 하므로 1.0.1에서 고치는 편이 낫다. |
| J: `byId`와 `applyStrings`가 네 곳에 반복 | 스토어 제출 뒤로 미뤄도 된다 | 사용자 영향과 거절 위험이 없다. 네 확장 페이지를 건드리는 리팩터링이라 E2E 전체 재검증이 필요하다. Rule of Three를 넘었으므로 다음에 이 페이지들을 고칠 때 `src/shared/dom.ts`로 모은다. |
| `⌥⇧P` 기호 병기 | 스토어 제출 뒤로 미뤄도 된다 | 사용자가 처음 키를 잘못 읽었으나 스스로 정정했고 결함이 아니었다. 온보딩 문구(`src/onboarding/strings.ts:14-15`)를 바꾸면 스크린샷 5번을 다시 만들고 다시 승인받아야 한다. 거절 위험은 없다. 설명 문구(`docs/store/listing.md:36`, `:43`)에만 넣는 것은 코드 위험이 없으니 사용자가 원하면 제출 때 넣을 수 있다. |

## 5. 계획서에 채워야 할 마감 항목 제안

계획서는 고치지 않았다. 다음을 제안한다.

- **`## Status`**: `Dry-run or check passed, or not applicable was recorded`는 329행에 해당 없음이 기록되어 있으므로 체크한다. `Implemented`, `Module acceptance passed`, `Surface integration passed`는 구현 작업마다 `goal verify` 종료 코드 0이 기록되어 있으므로 체크하되, `present-runtime`의 지문이 낡았다는 298행의 메모를 함께 둔다. `Reviewed`는 이 리뷰가 `finalReview`로 기록되고 오케스트레이터의 최종 E2E와 `package:verify`가 통과한 뒤 체크한다. `Goal completed`는 `goal finish` 뒤에 체크한다.
- **`Goal final review evidence record:`**(332행): `docs/review/final-review.md`, 판정 "조건부 인정", 리뷰어 `claude-opus-5-5`, 차단 결함 0, 권장 6, 참고 8.
- **`Memory promotion:`**(333행): "진행 중" 대신 다음 노트로 승격을 제안한다. 각 노트 한 줄을 `MEMORY.md`의 Domain Knowledge에 더한다.
  - `docs/memory/chrome-mv3-platform.md`: `activeTab`과 `file://` 토글(A7, S1), 확장 페이지의 `file://` 읽기는 `activeTab`으로 안 열림(S2), `tabs` 권한 없이 `tabs.connect` 가능(L23), 주입 거부 문자열(L25), `window.print()` 응답 시점(H).
  - `docs/memory/build-and-test.md`: Node 24의 `node --test` 글롭(L27), ERE만 쓰는 `grep`과 ugrep 한계(L15, L24, L27), Puppeteer `installExtension`과 headful `page.pdf`(L6, L11), 팝업 `setViewport` 오류(L28), ZIP 해시의 시간대 의존(이 리뷰).
  - `docs/memory/pdfjs.md`: 6.5.438의 최소 Chrome 147 도출(L10), `isEvalSupported`와 `enableScripting` 무효, 표준 폰트 요청 범위, 취소 예외(L14).
  - `docs/memory/pota-workflow.md`: `replan`이 미완료 작업 전체를 교체(L26), `goal verify`의 `shell:false`(L8), `--kind`의 `|` 구분(L2), 설계 전 작업은 `light`(L1), 서브에이전트의 `goal` 금지와 보고 문구(L3, L16), `Plan` 유형의 모델 치환(L9).
- **`Rule candidates:`**(334행): "none" 대신 다음을 제안한다. (1) 검사용 `grep`은 ERE만 쓰고 종료 코드를 함께 출력한다(L15, L24 재발). (2) `goal replan --tasks`에는 미완료 작업 전체를 넣고 실행 뒤 `goal status`로 확인한다(L26). (3) 아이콘이나 패키지 입력이 바뀌면 이전 ZIP 해시를 "대체됨"으로 표시하고 마지막 `npm run package` 값만 현재 값으로 적는다(L28과 결함 1). (4) 공개 저장소에 넣는 문서는 개인 정보 검사 범위에 포함한다(결함 6, 7, 12).
- **`Verification pass count:`**(335행): 작업별 `goal verify` 기록 수를 Pota 기록에서 세어 적는다. 이 리뷰는 1회(타입 검사, 단위 102/102, `package` 2회, `package-contents` 8/8)이고 E2E와 `package:verify`는 오케스트레이터의 최종 실행으로 적는다.
- **낡은 해시 정리**: 300행 `25ffedb4…`와 302행 `2fa57492…`에 "대체됨(아이콘 변경)"을 적고, 현재 기준으로 `release/podium-1.0.0.zip` sha256 `7ae56f9496875b023af9d553be140f57f8df429e85eebeace96c19e2cfa90d38`, 2,272,568 B, 219개 항목, 압축 전 4,358,271 B, 소스 커밋 `22b4bfe`, `icons/icon-128.png` sha256 `8232e27e7418814f760d705a65eba91c27e0a17af7e7485b7659e38855a221d6`, 같은 환경(KST)에서 두 번 생성해 같음을 기록한다.
- **그 밖의 낡은 줄**: 122행을 245행의 approve로 맞추고, 98행에 `ux-signoff`, `release-signoff`, `final-review`의 코드 체크포인트(또는 해당 없음과 이유)를 적고, 324~327행 작업의 수행자와 Effective model을 적고, 328행이 과거 기록임을 표시한다.

## 6. 실행한 명령과 결과

| 명령 | 종료 코드 | 결과 |
|---|---|---|
| `npm run typecheck` | 0 | `tsc --noEmit` 오류 없음 |
| `PODIUM_OUT_DIR=dist-final-review npm run build` | 0 | 7 entries, 13 static files |
| `PODIUM_OUT_DIR=dist-final-review node --test "tests/unit/**/*.test.ts"` | 0 | 102/102 pass |
| `npm run package` (1회째) | 0 | 219 files, 2,272,568 bytes, sha256 `7ae56f94…` |
| `npm run package` (2회째, 재현성) | 0 | 같은 sha256 |
| `node --test tests/package/package-contents.test.ts` | 0 | 8/8 pass (창을 띄우지 않는 파일만) |
| `unzip -l`, `unzip -Z1`, `unzip -p`, `shasum -a 256`, `file`, `cmp` | 0 | 3.2, 3.8의 측정값 |
| 스크래치 패드의 일회용 스크립트로 PNG 알파 경계 상자 측정 | 0 | 128 아이콘 그림 96×96, 사방 16px 투명 |
| ZIP을 스크래치 패드에 풀어 `grep -E`로 위험 API와 URL 검사 | 0 | 3.2의 결과 |
| `git grep -IE`(이메일 형태, 홈 경로, 임시 경로, 토큰 형태, 모든 커밋) | 이메일 0건, 토큰 0건(종료 1, 일치 없음) | 3.6의 결과 |
| `git log --all --format=…`, `git rev-parse`, `git status -sb` | 0 | 작성자 noreply, 원격과 같음 |
| `diff -rq dist dist-final-review` | 0 | `npm run package`가 다시 만든 `dist`는 현재 소스의 새 빌드와 같다 |
| `rm -rf dist-final-review`와 스크래치 패드 압축 해제 폴더 | 0 | 정리 완료, `git status`는 `.npmrc` 미추적 하나로 리뷰 전과 같음 |
| 추적 파일 이름에서 민감 파일 패턴을 찾는 `grep` | 실행 안 됨 | 보안 훅이 막았고 우회하지 않았다 |

- **바뀐 무시 대상 산출물**: `release/podium-1.0.0.zip`(이전 `2fa57492…`, 첫 아이콘 포함)이 `7ae56f94…`로 바뀌었고 `dist/`가 다시 빌드되었다(내용은 현재 소스의 새 빌드와 같음). 둘 다 `.gitignore` 대상이다.
- **모델**: `claude-opus-5-5`. 하위 에이전트는 쓰지 않았다. 호스트 작업 목록 도구는 쓰지 않았다.
- **실행하지 않은 것과 이유**: E2E(`npm test`, `npm run test:e2e`)와 `npm run package:verify`는 화면이 있는 Chrome 창을 띄우므로 실행하지 않았다(`tests/e2e/helpers/extension.ts:39`의 `headless: false`, `tests/package/package-load.test.ts:37`). `node scripts/screenshots.mjs`와 `node store/make-icons.mjs`도 브라우저를 띄우므로 실행하지 않았다. 처리방침 페이지, GitHub Issues, 스토어 이름 검색, 상표 검색은 네트워크 금지로 하지 않았다. `goal` 명령은 실행하지 않았다.

LEARNINGS: 디스크의 `release/*.zip`은 아이콘 변경 뒤에도 자동으로 갱신되지 않아 리뷰 시작 때 승인 전 아이콘을 담고 있었으므로 해시를 기록하기 전에 반드시 `npm run package`를 다시 실행한다. ZIP 항목 시각은 UTC 자정이 아니라 로컬 시각(KST 09:00)으로 저장되어 해시가 시간대에 따라 달라질 수 있다. `npm run package:verify`는 `package-load`가 headful Chrome을 띄우므로 창을 띄우면 안 되는 검증에서는 `npm run package`와 `node --test tests/package/package-contents.test.ts`만 쓴다. 보안 훅은 `grep` 정규식 안의 민감 파일 이름 패턴도 막는다. 한글이 든 `git grep` 출력을 `cut`에 넘기면 "Illegal byte sequence"로 실패한다.
