# Podium `triage-plan` 조사·설계 입력 보고서 (전체)

- 실행 모델 ID: `claude-opus-5-5`
- 등급 초과 없음. ESCALATE하지 않는다.
- 저장소 파일은 수정하지 않았고 의존성도 설치하지 않았다. 실측용 임시 파일은 scratchpad에만 만들었다.
- 읽은 문서: `MEMORY.md`(Domain Knowledge 비어 있음), `PLAN.md`, `docs/plan/podium-extension.md`(Request Brief A1~A6, Non-scope, 제약), Pota 2.9.0의 `skills/pota-plan/heavy-path.md`, `delegation.md`, goal 상태 검증 코드.
- 앞서 `goal verify`로 기록한 `planArtifact`, `triageDecision` 증거는 말씀대로 계획서 초안에 대한 `plan check` 결과일 뿐이다. 실제 triage 결정 증거가 아니다.
  - 그때 종류를 쉼표로 넘겨 `planArtifact,triageDecision`이라는 이름의 기록이 하나 더 생겼다. 종류 이름이 정확히 일치해야 인정되므로 완료 판정에는 쓰이지 않는다.

---

## 1. 도구 준비 상태

**toolcheck 결과** (설치 옵션 없이 실행, 종료 코드 0)
```
Pota toolcheck: /Users/munbeom/SideProjects/podium
Detected stacks: none
```

| 항목 | 상태 |
|---|---|
| Node | `v24.21.0` |
| npm / pnpm / yarn | `11.19.0` / `12.25.1` / `1.22.22` |
| bun | 없음. 이 프로젝트에는 필요하지 않다. |
| `zip`, `unzip` | 있음 (`/usr/bin/zip`, `/usr/bin/unzip`) |
| Google Chrome | 정식판 `158.0.8127.108` |

**실측으로 확인한 것**
- Node 24는 `.ts` 테스트를 바로 실행한다(타입 제거). scratchpad에서 `node --test "tests/unit/**/*.test.ts"`가 1/1 pass로 끝났다.
- `node --test tests/unit`처럼 디렉터리만 넘기면 `Cannot find module` 오류가 난다. 따옴표로 감싼 글롭을 써야 한다.
- 정식판 Chrome은 137부터 `--load-extension` 플래그를 지원하지 않는다. 자동 E2E는 Puppeteer가 받는 Chrome for Testing으로 돌리고, 사람이 하는 확인은 `chrome://extensions`의 "압축해제된 확장 프로그램 로드"로 한다.

**아직 없는 것과 설치 제안** (직접 설치하지 않았다. `scaffold` 작업에서 실행한다)
- 패키지 매니저는 Node에 포함된 npm을 권장한다.
- 버전은 정확히 고정한다. 레지스트리 조회 결과는 다음과 같다(2026-12-02 기준).

| 패키지 | 최신 버전 | 공개일 | 고정 방침 |
|---|---|---|---|
| pdfjs-dist | 6.5.438 | 2026-11-01 | 그대로 고정 |
| esbuild | 0.28.2 | 2026-08 | 그대로 고정. 의존성 0개 |
| typescript | 7.0.2 | 2026-07 | 그대로 고정 |
| puppeteer | 25.19.0 | 2026-11-25 | 2주가 안 지났다. 2026-11-18 이전 릴리스로 고정 |
| @types/chrome | 0.3.9 | 2026-11-27 | 2주가 안 지났다. 이전 릴리스로 고정 |

```
npm install --save-exact pdfjs-dist@6.5.438
npm install --save-dev --save-exact esbuild@0.28.2 typescript@7.0.2 puppeteer@<2026-11-18 이전 버전> @types/chrome@<2주 이상 지난 버전>
```
Chrome for Testing은 Puppeteer 설치 과정에서 함께 내려받는다. 필요하면 `npx puppeteer browsers install chrome`로 받는다.

---

## 2. 기술 조사 결과

### 2.1 PDF.js를 MV3 확장에 번들하는 방법, CSP 제약, 라이선스 고지

**CSP**
- MV3의 `extension_pages` 기본 CSP는 `script-src 'self'; object-src 'self';`이다.
- 허용되는 최소값은 `script-src 'self' 'wasm-unsafe-eval'; object-src 'self';`이고, 다른 스크립트 출처는 추가할 수 없다.
- 기본 CSP에서는 WebAssembly가 꺼져 있다.

**원격 코드 금지**
- JS와 WASM은 모두 패키지 안에 있어야 한다.
- 원격 코드를 불러오는 코드는 쓰이지 않더라도 반려 사유(Blue Argon)가 된다. JSON 같은 데이터와 CSS는 원격 코드에 해당하지 않는다.

**pdfjs-dist 6.5.438 구성** (jsDelivr 파일 목록으로 확인)
- `build/pdf.min.mjs` 474KB, `build/pdf.worker.min.mjs` 1.27MB
- `wasm/`: `openjpeg.wasm`, `jbig2.wasm`, `qcms_bg.wasm`, `quickjs-eval.wasm`, 그리고 `*_nowasm_fallback.js`
- `cmaps/`, `standard_fonts/`, `iccs/`

**PDF.js 공식 Chromium 확장이 쓰는 방식** (`extensions/chromium/manifest.json`)
- `"extension_pages": "script-src 'self' 'wasm-unsafe-eval'; object-src 'self'"`
- 즉 WASM을 쓰려면 `'wasm-unsafe-eval'`이 필요하다.
- `*_nowasm_fallback.js` 파일이 있으므로 WASM 없이 JS 대체 경로로 동작할 가능성이 있다. 이것은 파일 이름에서 나온 **추정**이며 S6에서 실측한다.

**권장 번들 구성**
- `pdf.min.mjs`는 esbuild로 묶는다.
- 워커는 `GlobalWorkerOptions.workerSrc = chrome.runtime.getURL("pdfjs/pdf.worker.min.mjs")`로 패키지 안 파일을 가리킨다.
- `cMapUrl`, `standardFontDataUrl`은 패키지 안 경로로 지정한다. 한글 PDF 중 폰트를 넣지 않은 문서 때문에 cmaps는 포함한다.
- `pdf.sandbox*.mjs`와 `quickjs-eval.*`(PDF 안의 JS를 실행하는 eval 엔진)는 넣지 않는다. 슬라이드 보기에는 필요 없고, 심사에서 eval 엔진이 눈에 띌 수 있다. 심사 영향 자체는 **미확인**이다.
- WASM 포함 여부는 결정 D7로 남긴다.

**로컬 파일 읽기 경로**
- PDF.js(master `src/display/network_stream.js`)는 http(s)가 아닌 URL을 `PDFNetworkStream`(XHR)으로 읽는다.
- Podium은 파일 선택 경로에서 `File` 객체의 `ArrayBuffer`를 `getDocument({data})`로 넘기므로 네트워크를 쓰지 않는다.

**라이선스 고지**
- pdfjs-dist는 Apache-2.0이다. 패키지에 NOTICE 파일은 없고 `LICENSE`만 있다.
- 함께 배포하는 하위 자산에도 각자 라이선스 파일이 있다.
  - `wasm/LICENSE_OPENJPEG`: BSD 2조항
  - `wasm/LICENSE_JBIG2`: PDFium BSD
  - `wasm/LICENSE_QCMS`: MIT
  - `wasm/LICENSE_PDFJS_*`: Apache-2.0
  - `iccs/LICENSE`: CC0
  - `cmaps/LICENSE`, `standard_fonts/LICENSE_FOXIT`, `standard_fonts/LICENSE_LIBERATION`: 존재만 확인했고 종류는 **미확인**
- 권장 방식:
  - 실제로 넣는 자산의 라이선스 원문을 그대로 `THIRD_PARTY_NOTICES.md`에 모아 ZIP에 넣는다.
  - esbuild는 `legalComments: "eof"`로 라이선스 주석을 보존한다.
  - 복사하는 `pdf.worker.min.mjs`는 머리말 주석이 그대로 남는다.
  - 패키지 테스트에서 고지 파일이 있는지 확인한다.

### 2.2 `file://` PDF를 확장 뷰어로 여는 방법과 권한 비용

| 방식 | 필요 권한 | 설치 경고 | 판단 |
|---|---|---|---|
| (a) 뷰어 페이지의 파일 선택, 드래그 앤 드롭 | 없음 | 없음 | **기본 진입점으로 권장.** 토글이 필요 없다. |
| (b) PDF 탭에서 확장 버튼 → `viewer.html?file=<url>` | `activeTab`, 사용자 토글 | 없음 | 보조 진입점. 확장 페이지가 `file://`을 읽을 수 있는지는 **미확인**(S2). 실패하면 `host_permissions: ["file:///*"]`를 추가해야 한다. |
| (c) DNR로 모든 로컬 PDF를 자동 가로채기 (PDF.js 방식) | `declarativeNetRequestWithHostAccess`, `file:///*`, 토글, 리디렉트 대상의 `web_accessible_resources` | DNR WithHostAccess는 경고 없음 | **비권장.** Chrome 기본 뷰어를 대체해 사용자 기대와 단일 목적 설명이 흐려진다. 권한도 늘어난다. |
| (d) `webNavigation`으로 가로채기 | `webNavigation` | "Read your browsing history" | **금지** |

**근거**
- PDF.js 확장 `pdfHandler.js`:
  - DNR 규칙 `regexFilter: "^file://.*\\.pdf$"`로 리디렉트한다(L84-91). 주석은 "isAllowedFileSchemeAccess가 true일 때만 동작"이라고 적고 있다.
  - 토글이 꺼져 있으면 `webNavigation.onBeforeNavigate`로 처리한다(L279-315).
- DNR 문서: 리디렉트에는 호스트 권한이 필요하다. `extensionPath`로 리디렉트하려면 대상이 web accessible이어야 한다.
- `chrome.extension.isAllowedFileSchemeAccess()`는 사용자가 켜는 "파일 URL에 대한 액세스 허용" 상태를 돌려준다.
- Chromium 118부터 확장이 tabs/windows API로 `file:` URL에 이동하는 것은 이 토글이 켜져 있을 때만 허용된다.

**Chromium 소스로 확인한 사실** (`chromium/chromium` main, 2026-12-02 조회. Chrome 158 정식판과 같다는 것은 **추정**)
- `extensions/browser/permissions/active_tab_permission_granter.cc` L202-206: `activeTab`은 `util::AllowFileAccess`가 거짓이면 file 스킴 권한을 주지 않는다. 즉 **`file://`에서 activeTab 주입을 하려면 토글이 반드시 켜져 있어야 한다.**
- `extensions/common/manifest_handlers/permissions_parser.cc` L129-133: activeTab만 선언해도 `wants_file_access`가 참이 된다. 따라서 **호스트 권한 없이도 토글이 노출된다.**
- `extensions/common/permissions/permission_message_util.cc` L46-52: `exclude_file_scheme`에 따라 **`file:///*` 호스트 권한은 설치 경고에서 빠진다.** 다만 스토어 심사에서 이 권한을 어떻게 보는지는 **미확인**이다.
- `extensions/common/manifest.h` L98-103: 압축해제(unpacked) 확장은 처음부터 file 접근이 켜져 있다. 그래서 Puppeteer로 띄운 E2E에서도 `file://` fixture를 쓸 수 있을 것으로 **추정**한다(S1에서 실측).

**안내 흐름 참고** (PDF.js `web/chromecom.js`)
- `chrome://extensions/?id=<id>`로는 직접 이동할 수 없다. 백그라운드에서 탭을 연다.
- 토글을 바꾸면 확장이 다시 로드되고, 열려 있던 확장 탭은 닫힌다.
- 그래서 토글 안내와 함께 파일 선택 대체 경로를 같이 보여 준다.

### 2.3 발표 모드: 콘텐츠 스크립트 주입과 확장 페이지 비교

| 기준 | 콘텐츠 스크립트 (`activeTab` + `scripting`, 사용자 실행) | 확장 페이지 |
|---|---|---|
| 상대 경로 이미지, CSS, 폰트, 작성자 JS | 원본 문서 그대로 유지 | 파일 선택으로 읽으면 상대 경로가 깨진다. 디렉터리 선택과 blob 재작성이 필요해 복잡하다. 확장 페이지의 iframe에 `file:`을 띄우는 것은 막힐 것으로 **추정**한다. 작성자 inline 스크립트는 확장 CSP에 막혀 sandbox 페이지가 따로 필요하다. |
| 권한 | 설치 경고 없음 (activeTab, scripting 모두 "No warning") | 없음 |
| `file://` | 토글 필요 (소스로 확인) | 파일 선택이면 토글 불필요 |
| http(s), localhost 덱 | 같은 흐름으로 동작하고 토글이 필요 없다 | 불가 |
| 위험 | 작성자 CSS·JS와 충돌할 수 있다 | 격리는 좋지만 기능을 잃는다 |

**권장: 콘텐츠 스크립트.** 충돌 완화 방안은 다음과 같다.
- HUD는 Shadow DOM으로 격리한다.
- DOM 노드를 옮기지 않고 클래스를 토글한다.
- 키 처리는 발표 중에만 capture 단계 리스너로 한다.
- 종료하면 원래 상태로 되돌린다.

**호출 경로** (activeTab 문서에 근거)
- 진입은 툴바 액션, 팝업 버튼, `commands` 단축키다. 단축키도 activeTab을 부여하며, `commands`는 권한이 아닌 매니페스트 키다.
- 발표자 창은 `chrome.windows.create`로 띄우는 확장 페이지로 권장한다. 권한이 필요 없을 것으로 **추정**한다.

**`sidePanel`은 쓰지 않는 것을 권장한다.**
- 설치 경고는 없고 Chrome 114 이상, `open()`은 116 이상에서 쓸 수 있다.
- 하지만 쓸 곳이 없다. 스토어 정책은 "가장 좁은 권한"을 요구하고 미래 대비용 권한 요청을 금지한다.

**전체화면**
- 액션 클릭에서 주입한 스크립트가 `requestFullscreen()`를 바로 호출할 수 있는지는 **미확인**(S4)이다.
- 대체안: 창 전체 모드로 시작하고 `F` 키로 전체화면에 들어간다. 키 입력은 사용자 제스처로 인정된다.

### 2.4 인쇄 CSS 기반 PDF 내보내기의 한계와 UX

**저장 대화상자를 없앨 수 없다**
- `chrome.printing`은 ChromeOS 전용이다.
- `debugger` 권한의 `Page.printToPDF`는 "Access the page debugger backend"와 "Read and change all your data on all websites" 경고가 붙으므로 금지한다.
- 그래서 `window.print()`를 호출하고 사용자가 대상에서 "PDF로 저장"을 고르는 방식만 남는다.

**CSS 사실관계**
- `@page { size: <가로> <세로> }`에는 임의 길이를 쓸 수 있다. MDN 기준 Baseline 2024다.
- `@page { margin: 0 }`이면 Chrome이 붙이는 머리글·바닥글이 들어갈 자리가 없어 표시되지 않는다(Chrome 블로그).
- Chrome 131부터 `@page` 여백 상자를 지원한다.
- `print-color-adjust: exact`로 배경을 보존한다(MDN Baseline 2025). 다만 사용자 설정이 우선하는 "힌트"다.

**한계**
- 사용자가 대화상자에서 배율, 여백, 배경 그래픽을 바꾸면 결과가 달라진다. 팝업에 "대상: PDF로 저장, 여백: 기본값, 배율: 100%" 안내를 둔다.
- `position: fixed` 요소는 모든 쪽에 반복된다. 인쇄 모드에서는 슬라이드 밖 요소를 숨긴다.
- `loading=lazy` 이미지는 미리 로드하고 `document.fonts.ready`를 기다린다.
- 전환과 애니메이션은 끈다.
- `video`와 `iframe`이 어떻게 출력되는지는 **미확인**이다.
- `1920px 1080px`는 96dpi 기준 20in × 11.25in, 즉 1440pt × 810pt로 출력될 것으로 **추정**한다(S5).
- Chrome의 최대 용지 크기는 **미확인**이다.

**UX 흐름**
1. 팝업에서 "PDF로 내보내기"를 누른다.
2. 인쇄 모듈을 주입한다.
3. 인쇄 클래스와 `@page`를 적용한다. 슬라이드마다 `break-after: page`, 단계 표시 요소는 모두 보이게 한다.
4. `print()`를 호출한다.
5. `afterprint`에서 원상 복구한다.

**자동 검증**
- Puppeteer `page.pdf({ preferCSSPageSize: true })`로 같은 엔진에서 PDF를 만든다.
- 이미 의존성인 pdfjs-dist로 쪽 수와 크기를 검사한다. 대화상자 UX는 사람이 확인한다.

### 2.5 권한 최소 구성과 심사 관점 위험

**권장 최소 매니페스트**
```json
"permissions": ["activeTab", "scripting"],
"content_security_policy": { "extension_pages": "script-src 'self' 'wasm-unsafe-eval'; object-src 'self'" }
```
- `host_permissions`, `content_scripts`, `web_accessible_resources`는 두지 않는다.
- CSP의 `'wasm-unsafe-eval'`은 D7 결정에 따른다. WASM을 빼면 CSP 키 자체를 생략한다.

| 권한/키 | 설치 경고 | 심사 관점 | 결정 |
|---|---|---|---|
| `activeTab` | 없음 | `<all_urls>` 대신 쓰라고 권장되는 권한이다 | 채택 |
| `scripting` | 없음 | 호스트 권한 없이 activeTab과 함께 쓰는 표준 조합이다 | 채택 |
| `commands` (키) | 권한 아님 | 단축키도 activeTab을 부여한다 | 채택 |
| `file:///*` 호스트 권한 | 없음 (Chromium 소스) | 심사 영향 **미확인** | S2가 실패할 때만 추가 |
| `sidePanel` | 없음 | 쓸 곳이 없어 "미래 대비 금지"에 걸린다 | 제외 |
| `storage` | 없음 | 저장할 설정이 없다 | 제외 (필요하면 D10에서 재검토) |
| `contextMenus` | 없음 | 진입점을 더 둘 필요가 없다 | 제외 |
| `tabs` | "Read your browsing history" | activeTab으로 URL을 얻을 수 있다 | 금지 |
| `downloads` | "Manage your downloads" | 인쇄 대화상자로 저장한다 | 금지 |
| `webNavigation` | "Read your browsing history" | | 금지 |
| `declarativeNetRequest` | "Block content on any page" | | 금지 |
| `debugger` | 두 개의 강한 경고 | | 금지 |
| `<all_urls>` | 넓은 경고 | 넓은 호스트 권한은 심사가 길어진다 | 금지 |
| CSP `'wasm-unsafe-eval'` | 해당 없음 | 허용된 최소값이지만 심사 영향은 **미확인** | D7 |

**스토어 제출 관련**
- 심사 기간을 늘리는 요인: 넓은 호스트 권한, 민감한 실행 권한, 코드 양. 난독화는 금지이고 minify는 허용된다. PDF.js가 크기 때문에 코드 양이 늘어나는 것은 위험 요인이다.
- 단일 목적: "슬라이드 발표"라는 하나의 목적으로 세 기능을 설명해야 한다. 서로 무관한 기능을 묶은 것으로 보이면 안 된다.
- 개인정보 탭: 단일 목적 설명, 권한별 사유, 원격 코드 "No", 데이터 사용 인증, 개인정보 처리방침 URL을 채운다. 수집하는 데이터가 없을 때도 URL이 필수인지는 **미확인**이다.
- 등록 이미지: 128×128 아이콘(그림 96×96, 사방 16px 여백)과 스크린샷 1장 이상(1280×800 또는 640×400, 최대 5장)이 필수다. 440×280 프로모 타일은 선택이지만 없으면 목록에서 뒤로 밀린다.

### 출처
- MV3 CSP: https://developer.chrome.com/docs/extensions/reference/manifest/content-security-policy
- 원격 코드: https://developer.chrome.com/docs/extensions/develop/migrate/remote-hosted-code
- activeTab: https://developer.chrome.com/docs/extensions/develop/concepts/activeTab
- 권한 경고 목록: https://developer.chrome.com/docs/extensions/reference/permissions-list
- 권한 경고 개요: https://developer.chrome.com/docs/extensions/develop/concepts/permission-warnings
- scripting: https://developer.chrome.com/docs/extensions/reference/api/scripting
- chrome.extension: https://developer.chrome.com/docs/extensions/reference/api/extension
- declarativeNetRequest: https://developer.chrome.com/docs/extensions/reference/api/declarativeNetRequest
- sidePanel: https://developer.chrome.com/docs/extensions/reference/api/sidePanel
- chrome.printing: https://developer.chrome.com/docs/extensions/reference/api/printing
- 심사 절차: https://developer.chrome.com/docs/webstore/review-process
- 권한 정책: https://developer.chrome.com/docs/webstore/program-policies/permissions
- 단일 목적: https://developer.chrome.com/docs/webstore/program-policies/quality-guidelines
- 개인정보 탭: https://developer.chrome.com/docs/webstore/cws-dashboard-privacy
- 등록 이미지: https://developer.chrome.com/docs/webstore/images
- 인쇄 여백 상자: https://developer.chrome.com/blog/print-margins
- MDN `@page size`: https://developer.mozilla.org/en-US/docs/Web/CSS/@page/size
- MDN `print-color-adjust`: https://developer.mozilla.org/en-US/docs/Web/CSS/print-color-adjust
- `file:` URL 탐색 제한 (Chromium 118): https://groups.google.com/a/chromium.org/g/chromium-extensions/c/ZtCvVISQU54/m/tOjjlzkfAgAJ
- `--load-extension` 제거: https://groups.google.com/a/chromium.org/g/chromium-extensions/c/1-g8EFx2BBY/m/S0ET5wPjCAAJ
- Puppeteer 확장 가이드: https://pptr.dev/guides/chrome-extensions
- PDF.js Chromium 확장 (`manifest.json`, `pdfHandler.js`): https://github.com/mozilla/pdf.js/tree/master/extensions/chromium
- PDF.js `web/chromecom.js`: https://github.com/mozilla/pdf.js/blob/master/web/chromecom.js
- PDF.js `network_stream.js`: https://github.com/mozilla/pdf.js/blob/master/src/display/network_stream.js
- Chromium 소스 (https://github.com/chromium/chromium, main 브랜치):
  - `extensions/browser/permissions/active_tab_permission_granter.cc`
  - `extensions/common/manifest_handlers/permissions_parser.cc`
  - `extensions/common/permissions/permission_message_util.cc`
  - `extensions/common/manifest.h`
- 버전 정보: npm registry (https://registry.npmjs.org/pdfjs-dist 등), jsDelivr `pdfjs-dist@6.5.438` 파일 목록 (https://data.jsdelivr.com/v1/packages/npm/pdfjs-dist@6.5.438?structure=flat)

---

## 3. 규약 초안 (Podium Slide Convention v1)

```html
<!doctype html>
<html lang="ko">
<head><meta charset="utf-8"><title>발표 제목</title><style>/* 작성자 스타일 */</style></head>
<body data-aspect="16:9" data-transition="fade">
  <section class="slide" data-title="소개">
    <h1>Podium</h1>
    <ul>
      <li data-step>첫째</li>
      <li data-step>둘째</li>
    </ul>
    <aside class="notes">발표자 노트(평문)</aside>
  </section>
  <section class="slide" data-notes="짧은 노트" data-transition="slide">…</section>
</body>
</html>
```

| 위치 | 속성/요소 | 값 | 없을 때의 기본 동작 |
|---|---|---|---|
| `<body>` | `data-aspect` | `W:H` 양의 정수 (예: `16:9`, `4:3`, `16:10`) | `16:9`. 캔버스 높이는 1080px로 고정하고 너비는 `1080×W/H`로 계산한다. 16:9는 1920×1080, 4:3은 1440×1080이다. |
| `<body>` | `data-transition` | `none` \| `fade` \| `slide` | `none` |
| `section.slide` | `data-title` | 텍스트 | 첫 `h1`~`h3` 텍스트, 없으면 "슬라이드 N" |
| `section.slide` | `data-notes` | 평문 | 노트 없음 |
| `section.slide` 자식 | `<aside class="notes">` | 평문 (`textContent`만 사용) | 노트 없음. `data-notes`와 둘 다 있으면 속성 → 요소 순서로 줄바꿈해 잇는다. 발표와 인쇄에서는 숨긴다. |
| `section.slide` | `data-transition` | 위와 같음 | 덱 기본값 |
| `section.slide` | `data-skip` | 값 없는 불리언 | 포함. 있으면 발표와 내보내기에서 뺀다. |
| 슬라이드 안 요소 | `data-step` | 값 없음 또는 양의 정수 | 단계 없음. 값 없는 요소는 문서 순서로 1, 2, 3…을 받고, 정수는 그 순서를 따른다. 같은 번호는 동시에 나타난다. 인쇄에서는 모두 보인다. |

**공통 규칙**
- 슬라이드는 `section.slide`를 문서 순서대로 모은다.
- 다른 `section.slide` 안에 중첩된 `section.slide`는 슬라이드로 치지 않고 경고를 남긴다.
- 알 수 없는 `data-*` 속성은 무시한다(앞으로의 확장을 위해).
- 값이 잘못되면(`16x9`, `0:9`, `abc` 등) 기본값을 쓰고 `warnings[]`에 기록한다. 발표는 그대로 진행한다.
- `section.slide`가 하나도 없으면 발표를 시작하지 않고 "규약에 맞는 슬라이드(section.slide)를 찾지 못했습니다" 안내를 띄운다. 페이지는 바꾸지 않는다.
- 렌더링 계약: 작성자는 캔버스 px 기준으로 스타일을 쓴다. 발표 중에는 Podium이 슬라이드 상자를 캔버스 크기로 고정하고 비율을 유지한 채 확대·축소한다(남는 영역은 검은 여백).
- Claude Code 안내 문서에는 권장 CSS 스니펫 `section.slide{box-sizing:border-box;width:1920px;height:1080px;overflow:hidden;position:relative}`를 싣는다.
- 키 조작:
  - 다음: `→`, `↓`, `Space`, `PageDown`. 남은 단계가 있으면 단계부터 진행한다.
  - 이전: `←`, `↑`, `PageUp`
  - 처음/끝: `Home`, `End`
  - 전체화면 `F`, 발표자 창 `P`, 종료 `Esc`
  - URL 해시 `#3`은 3번째 슬라이드다.
- 속성 이름에 접두사(`data-podium-*`)를 붙이지 않는 것이 권장안이다. Claude Code가 따르기 쉽고, 적용 범위가 `section.slide` 안과 `body`로 한정되기 때문이다. 확정은 D1에서 한다.

---

## 4. 빌드 방식 권장안

**언어와 도구**
- TypeScript는 erasable 문법만 쓴다. `tsconfig`에 `erasableSyntaxOnly`를 켠다(TS 7 지원은 **추정**). Node 24의 타입 제거로 테스트를 바로 실행하기 위해서다.
- 번들러는 **esbuild 단독**에 작은 `scripts/build.mjs`를 붙인다.
  - esbuild는 의존성이 0개이고 여러 entry를 빠르게 묶는다.
  - Vite나 CRXJS 같은 플러그인 계층은 필요 없다.
- 프레임워크 없이 바닐라 DOM으로 만든다(A5).

**테스트**
- 단위 테스트: `node:test`. 이미 실측했다.
- 브라우저 테스트: Puppeteer와 Chrome for Testing.
  - `enableExtensions`, `page.triggerExtensionAction`, `extensionRealms`를 쓴다(pptr.dev 문서).
  - DOM이 필요한 파서 테스트도 실제 Chrome에서 돌린다. 그래서 jsdom이나 happy-dom은 넣지 않는다.
  - 생성된 PDF는 pdfjs-dist로 검사하므로 PDF 파싱 의존성도 따로 추가하지 않는다.

**최종 의존성**
- 런타임: `pdfjs-dist` 1개
- 개발: `esbuild`, `typescript`, `puppeteer`, `@types/chrome` 4개
- 패키징은 macOS 기본 `zip` CLI를 쓴다. 크로스 플랫폼이 필요해지면 다시 검토한다.

**빌드 entry 규칙**: `src/**/*.entry.ts`를 같은 상대 경로의 `.js`로 묶고, `.html`, `.css`, `.png`, `manifest.json`은 복사하고, pdfjs 자산은 선별해서 복사한다.
- entry 목록을 파일에 적지 않는 이유는 기능 작업들이 동시에 `build.mjs`를 고쳐 writeScope가 겹치는 일을 피하기 위해서다.
- `package.json` 스크립트, `pdfjs-dist` 의존성, pdfjs 자산 복사는 `scaffold`에서 미리 끝낸다. 그래서 기능 작업은 `package.json`과 `build.mjs`를 건드리지 않는다.

**디렉터리 구조 초안**
```
package.json  package-lock.json  tsconfig.json  .gitignore  README.md  THIRD_PARTY_NOTICES.md
scripts/build.mjs  scripts/package.mjs  scripts/screenshots.mjs
src/manifest.json
src/background/service-worker.entry.ts
src/popup/            (popup.html, popup.entry.ts, popup.css)
src/onboarding/       (파일 URL 액세스 안내)
src/content/present/  (present.entry.ts, present.css, hud.ts)
src/content/print/    (print.entry.ts, print-css.ts)
src/presenter/        (발표자 창)
src/viewer/           (PDF 뷰어)
src/shared/convention.ts  src/shared/navigation.ts  src/shared/messages.ts
src/icons/
tests/unit/  tests/e2e/  tests/e2e/helpers/  tests/fixtures/decks/  tests/fixtures/remote-code/
docs/spec/convention.md  docs/spec/claude-code-guide.md  docs/store/  docs/research/  docs/review/
examples/demo-deck.html
spikes/platform/      (스파이크 전용, 패키지에서 제외)
dist/  release/       (gitignore)
```

**npm scripts**

| 스크립트 | 내용 |
|---|---|
| `build` | `node scripts/build.mjs` |
| `typecheck` | `tsc --noEmit` |
| `test:unit` | `node --test "tests/unit/**/*.test.ts"` |
| `test:e2e` | `npm run build && node --test --test-concurrency=1 "tests/e2e/**/*.test.ts"` |
| `test` | 단위 + E2E |
| `package` | `node scripts/package.mjs` |

---

## 5. 작업 분할안 (`goal replan --tasks`)

**넣기 전 확인할 점**
- 요청대로 `triage-plan`은 넣지 않았다.
- 첫 작업 `spike-platform`의 `dependsOn`은 `[]`로 두었다. `triage-plan`이 replan 전에 완료되면 `["triage-plan"]`으로 바꿔도 된다. 다만 완료되지 않은 채로 빠진 작업을 참조하면 그래프 검증이 실패한다.
- `spike-platform`은 `route: "light"`로 둔다. Heavy 작업은 완료된 design 작업이 있어야 끝낼 수 있는데, 이 스파이크는 design 작업보다 먼저 돌기 때문이다.
- `heavy-design`은 heavy-path 규칙대로 가장 강한 등급(`fable`, effort `high`)으로 디스패치한다.
- 지원 필드만 담았다. 검증 명령은 아래 표에 따로 적었다.

```json
[
  {"id":"spike-platform","title":"플랫폼 실측 스파이크 S1~S7: file:// 주입, 확장 페이지 file:// 읽기, Puppeteer activeTab, 액션 후 전체화면, 인쇄 PDF 크기, PDF.js CSP/WASM, 번들 크기","route":"light","dependsOn":[],"writeScope":["spikes/platform","docs/research/platform-spike.md"],"requiredEvidence":["moduleAcceptance","surfaceIntegration"]},
  {"id":"heavy-design","title":"Heavy 설계: 선결 결정 D1~D12 확정 후 계획 문서 Heavy Design 갱신","kind":"design","route":"heavy","dependsOn":["spike-platform"],"writeScope":["docs/plan/podium-extension.md"],"requiredEvidence":["designRecord","planReview"]},
  {"id":"scaffold","title":"확장 골격: npm/TS/esbuild 빌드, 최소 매니페스트와 서비스 워커, pdfjs 자산 복사, 매니페스트 정책 테스트, Puppeteer E2E 하네스","route":"heavy","dependsOn":["heavy-design"],"writeScope":["package.json","package-lock.json","tsconfig.json",".gitignore","scripts/build.mjs","src/manifest.json","src/background","src/icons","tests/unit/manifest-policy.test.ts","tests/e2e/helpers","tests/e2e/load.test.ts"],"requiredEvidence":["moduleAcceptance","surfaceIntegration"]},
  {"id":"convention-parser","title":"규약 스펙 문서, Claude Code 안내, 규약 파서, 덱 fixture, 데모 덱","route":"heavy","dependsOn":["scaffold"],"writeScope":["docs/spec/convention.md","docs/spec/claude-code-guide.md","src/shared/convention.ts","tests/unit/convention-values.test.ts","tests/e2e/parser.test.ts","tests/fixtures/decks","examples/demo-deck.html"],"requiredEvidence":["moduleAcceptance","surfaceIntegration"]},
  {"id":"present-runtime","title":"발표 런타임: 슬라이드 확대·축소, 키 이동, 단계 표시, 전환, 해시 동기화, Shadow DOM HUD, 종료 시 원복","route":"heavy","dependsOn":["convention-parser"],"writeScope":["src/content/present","src/shared/navigation.ts","tests/unit/navigation.test.ts","tests/e2e/present.test.ts"],"requiredEvidence":["moduleAcceptance","surfaceIntegration"]},
  {"id":"print-export","title":"인쇄 CSS 기반 PDF 내보내기: @page 크기, 슬라이드별 쪽 나눔, 단계 전부 표시, 노트와 HUD 숨김, 인쇄 후 원복","route":"heavy","dependsOn":["convention-parser"],"writeScope":["src/content/print","tests/unit/print-css.test.ts","tests/e2e/print.test.ts"],"requiredEvidence":["moduleAcceptance","surfaceIntegration"]},
  {"id":"pdf-viewer","title":"PDF 슬라이드 뷰어: 파일 선택, 드롭, ?file= 열기, 화면 맞춤 한 쪽 보기, 키 이동, 전체화면, 오류 처리","route":"heavy","dependsOn":["scaffold"],"writeScope":["src/viewer","tests/e2e/viewer.test.ts"],"requiredEvidence":["moduleAcceptance","surfaceIntegration"]},
  {"id":"presenter-view","title":"발표자 창: 현재 노트, 다음 슬라이드 제목, 경과 시간, 탭과의 양방향 이동 동기화","route":"heavy","dependsOn":["present-runtime"],"writeScope":["src/presenter","src/shared/messages.ts","src/content/present","src/background","tests/e2e/presenter.test.ts"],"requiredEvidence":["moduleAcceptance","surfaceIntegration"]},
  {"id":"entry-wiring","title":"진입점 연결: 팝업 3개 동작, commands 단축키, 파일 URL 액세스 안내 페이지, 주입 실패 안내","route":"heavy","dependsOn":["present-runtime","print-export","pdf-viewer","presenter-view"],"writeScope":["src/background","src/popup","src/onboarding","src/manifest.json","tests/e2e/entry.test.ts"],"requiredEvidence":["moduleAcceptance","surfaceIntegration"]},
  {"id":"ux-signoff","title":"사람 판정: 데모 덱으로 발표 가독성, 전환 느낌, 안내 문구 승인 및 피드백 반영","route":"heavy","approvalGate":true,"dependsOn":["entry-wiring"],"writeScope":["docs/review/ux-signoff.md","examples/demo-deck.html","src/content/present/present.css","src/viewer/viewer.css","src/onboarding"],"requiredEvidence":["moduleAcceptance","surfaceIntegration"]},
  {"id":"package-build","title":"제출용 ZIP 패키징, 서드파티 라이선스 고지, 원격 코드와 외부 통신 부재 검사, ZIP 내용 검사","route":"heavy","dependsOn":["entry-wiring"],"writeScope":["scripts/package.mjs","scripts/build.mjs","package.json","THIRD_PARTY_NOTICES.md","tests/unit/package-contents.test.ts","tests/unit/no-remote-code.test.ts","tests/fixtures/remote-code"],"requiredEvidence":["moduleAcceptance","surfaceIntegration"]},
  {"id":"store-listing","title":"등록 자료 초안: 설명, 단일 목적, 권한 사유, 개인정보 처리방침과 데이터 공개, README, 스크린샷 자동 생성, 아이콘","route":"heavy","dependsOn":["package-build","ux-signoff"],"writeScope":["docs/store","scripts/screenshots.mjs","store","README.md","src/icons","tests/unit/store-assets.test.ts"],"requiredEvidence":["moduleAcceptance","surfaceIntegration"]},
  {"id":"release-signoff","title":"사람 판정: 스토어 설명, 스크린샷, 아이콘, 개인정보 처리방침 호스팅 URL과 Podium 라이선스 승인","route":"heavy","approvalGate":true,"dependsOn":["store-listing"],"writeScope":["docs/store/release-checklist.md"],"requiredEvidence":["moduleAcceptance","surfaceIntegration"]},
  {"id":"final-review","title":"최종 독립 리뷰: 요구사항, 권한, 정책, 증거 대조 (goal finish)","kind":"review","route":"heavy","dependsOn":["release-signoff"],"writeScope":["docs/review/final-review.md"],"requiredEvidence":["moduleAcceptance","surfaceIntegration"]}
]
```

**병렬 가능성**
- `present-runtime`, `print-export`, `pdf-viewer`는 writeScope가 겹치지 않아 동시에 진행할 수 있다.
- `presenter-view`도 `print-export`, `pdf-viewer`와 겹치지 않는다.
- `ux-signoff`과 `package-build`도 서로 겹치지 않는다.

**승인 게이트의 뜻**
- `approvalGate`는 작업을 시작하기 전에 사람의 승인을 받는다는 뜻이다.
- 그래서 사람이 볼 자료는 앞 작업에서 미리 만든다. 데모 덱은 `convention-parser`, 스토어 자료는 `store-listing`에서 만든다.
- 게이트가 걸린 작업은 승인 기록과 피드백 반영을 맡는다.

**작업별 검증 명령과 `Tests:` 증거 문구** (`P` = `node "/Users/munbeom/.claude/plugins/cache/pota-harness/pota/2.9.0/scripts/pota.mjs"`)

| 작업 | 모듈 수용 검증 | 표면 통합 검증 | 자동 테스트 | `Tests:` 증거 문구 |
|---|---|---|---|---|
| spike-platform | `node spikes/platform/run.mjs` (S1~S7 결과를 JSON과 md로 기록. 프로브 실패도 결과로 기록하고 종료 코드는 0) | `node --test spikes/platform/report.test.mjs` (보고서에 S1~S7 결과 행이 모두 있는지) | 왼쪽 두 명령 | `Tests: spike report 7/7 probes recorded (pass N, fail M)` |
| heavy-design | `P plan check --root "/Users/munbeom/SideProjects/podium"` (designRecord 바인딩) | 같은 명령으로 planReview 바인딩 (`--watch docs/plan/podium-extension.md`) | 해당 없음 (설계) | `Tests: n/a (design) — plan check exit 0; Plan review: approve` |
| scaffold | `node --test tests/unit/manifest-policy.test.ts` | `npm run build && node --test tests/e2e/load.test.ts` (Chrome for Testing에 dist 로드, SW 등록, 콘솔 오류 0) | `npm run typecheck && npm test` | `Tests: unit manifest-policy X/X pass; e2e load 1/1 pass` |
| convention-parser | `node --test tests/unit/convention-values.test.ts` | `npm run build && node --test tests/e2e/parser.test.ts` (fixture마다 슬라이드 수, 노트, 단계, 비율, 경고 확인) | `npm test` | `Tests: unit convention-values X/X; e2e parser Y/Y fixtures pass` |
| present-runtime | `node --test tests/unit/navigation.test.ts` | `npm run build && node --test tests/e2e/present.test.ts` | `npm test` | `Tests: unit navigation X/X; e2e present Y/Y (restore outerHTML equal)` |
| print-export | `node --test tests/unit/print-css.test.ts` | `npm run build && node --test tests/e2e/print.test.ts` (PDF 쪽 수 = 표시 대상 슬라이드 수, 쪽 비율 = 덱 비율) | `npm test` | `Tests: unit print-css X/X; e2e print Y/Y (pages==slides, ratio ok)` |
| pdf-viewer | `npm run build && node --test --test-name-pattern="load" tests/e2e/viewer.test.ts` | `npm run build && node --test tests/e2e/viewer.test.ts` (fixture PDF는 테스트에서 page.pdf로 생성) | `npm test` | `Tests: e2e viewer X/X (load, nav bounds, errors)` |
| presenter-view | `npm run build && node --test --test-name-pattern="notes" tests/e2e/presenter.test.ts` | `npm run build && node --test tests/e2e/presenter.test.ts` | `npm test` | `Tests: e2e presenter X/X (sync both ways)` |
| entry-wiring | `node --test tests/unit/manifest-policy.test.ts` (권한 허용 목록 유지) | `npm run build && node --test tests/e2e/entry.test.ts` (액션 → 팝업 → 발표/내보내기/뷰어, 설치 시 안내 페이지) | `npm run typecheck && npm test` | `Tests: unit manifest-policy X/X; e2e entry Y/Y` |
| ux-signoff | `npm run build && node --test --test-name-pattern="demo" tests/e2e/parser.test.ts` | `npm test` (피드백 반영 후 회귀) | `npm test` | `Tests: full suite X/X pass after UX feedback; approval recorded in docs/review/ux-signoff.md` |
| package-build | `node --test tests/unit/no-remote-code.test.ts` (음성 fixture로 탐지기 자체도 검증) | `npm run package && node --test tests/unit/package-contents.test.ts` (`unzip -l`로 manifest, 고지 포함, `.map`·`quickjs`·`pdf.sandbox`·`spikes/` 미포함) | `npm test && npm run package` | `Tests: no-remote-code X/X; package-contents Y/Y; zip size N MB` |
| store-listing | `node --test tests/unit/store-assets.test.ts` (스크린샷 1280×800 PNG 1~5장, 128 아이콘, 문서 필수 항목) | `npm run build && node scripts/screenshots.mjs && node --test tests/unit/store-assets.test.ts` | `npm test` | `Tests: store-assets X/X; screenshots N generated` |
| release-signoff | `node --test tests/unit/store-assets.test.ts` | `npm test && npm run package && node --test tests/unit/package-contents.test.ts` | `npm test` | `Tests: full suite X/X; package re-verified; approval recorded` |
| final-review | `npm run typecheck && npm test` | `npm run package && node --test tests/unit/package-contents.test.ts tests/unit/no-remote-code.test.ts` (goal finish의 argv) | 왼쪽 두 명령 | `Tests: typecheck ok; suite X/X; package/policy Y/Y` |

참고: `goal verify --kind`로 증거 종류를 여러 개 넘길 때는 `|`로 구분한다(예: `"designRecord|planReview"`). 쉼표로 넘기면 이름이 하나로 합쳐진 기록이 생겨 필수 증거로 인정되지 않는다.

---

## 6. 테스트 계약

**요구사항**
- **R1 파서**
  - `section.slide`를 문서 순서로 모은다. 중첩된 슬라이드와 `data-skip`은 뺀다.
  - 속성 기본값을 적용하고 `warnings[]`를 돌려준다.
  - 노트는 평문만 다룬다.
- **R2 발표**
  - 시작과 종료, 다음·이전·처음·끝 이동.
  - 단계를 먼저 진행한다.
  - 비율을 유지해 확대·축소하고 남는 영역은 여백으로 채운다.
  - `#n` 해시와 동기화하고, 다시 시작해도 결과가 같다(멱등).
- **R3 내보내기**
  - 슬라이드 하나가 한 쪽이 된다. 쪽 비율은 캔버스 비율과 같다.
  - 단계 요소는 모두 보인다. 노트와 HUD는 출력하지 않는다. 인쇄 후 원상 복구한다.
- **R4 뷰어**
  - 파일 선택, 드롭, `?file=`로 연다.
  - 화면에 맞춰 한 쪽씩 보여 주고, 처음과 끝 경계에서 멈춘다. 전체화면을 지원한다.
  - 오류는 사용자에게 보여 준다.
- **R5 발표자 창**: 노트, 다음 슬라이드 제목, 경과 시간을 보여 주고 이동을 양방향으로 동기화한다.
- **R6 진입점**
  - 팝업의 세 동작과 단축키가 동작한다.
  - 토글이 꺼져 있거나 제한된 페이지면 원인과 해결 방법을 안내한다.
  - 설치하면 안내 페이지가 열린다.
- **R7 정책**
  - 권한은 `{activeTab, scripting}`의 부분집합이다. D5 결과에 따라 `file:///*`가 추가될 수 있다.
  - `host_permissions`와 `web_accessible_resources`는 없다. CSP는 정해 둔 값과 같다.
  - 원격 코드와 외부 통신이 없다. 라이선스 고지를 동봉한다.

**불변 조건**
- **I1** 확장 코드는 자기 출처, `blob:`, `data:`, 사용자가 연 `file:` 밖으로 요청을 보내지 않는다. 정적 검사로 `fetch`, `XMLHttpRequest`, `WebSocket`, `sendBeacon`, `EventSource`의 URL 인자와 `import("http`를 본다. E2E에서는 네트워크 요청을 기록해 확인한다.
- **I2** 발표나 인쇄를 종료한 뒤 문서의 `outerHTML`, 스크롤 위치, 작성자 클래스가 시작 전과 같다.
- **I3** 파서는 문서를 바꾸지 않는다(순수 함수).
- **I4** 현재 인덱스는 항상 0 이상 n-1 이하, 단계는 0 이상 최대 단계 이하다.
- **I5** PDF 쪽 수는 표시 대상 슬라이드 수와 같다.
- **I6** 매니페스트 권한은 허용 목록의 부분집합이다.
- **I7** 렌더링한 슬라이드의 가로/세로 비율은 `data-aspect`와 같다(오차 1px 이내).

**경계 조건**
- 덱:
  - 슬라이드 0장, 1장, 200장(성능)
  - 단계 0개, 같은 번호, 값 있는 단계와 없는 단계 혼합
  - 비율 값 `16x9`, `0:9`, `abc`, `  4:3 `
  - 노트 1만 자, 노트에 HTML 포함(텍스트로만 표시)
  - 중첩 slide, 슬라이드 안 `iframe`/`video`/`canvas`
  - 처음에서 이전, 끝에서 다음, `#0`, `#999`
- PDF:
  - 1쪽, 가로·세로가 섞인 문서, 300쪽
  - 폰트를 넣지 않은 CJK 문서
  - 암호가 걸린 파일, 손상된 파일, 0바이트 파일, PDF가 아닌 파일
- 주입 환경:
  - 토글 OFF 상태
  - `chrome://` 페이지와 웹스토어 페이지(주입 불가)
  - 이미 발표 중인데 다시 실행

**실패 모드와 기대 동작**
| 실패 상황 | 기대 동작 |
|---|---|
| 주입 실패 (토글 OFF, 제한 페이지) | 팝업에 원인과 안내 링크를 보여 준다 |
| 규약 미준수 | 안내만 하고 페이지는 바꾸지 않는다 |
| PDF 로드 실패, 암호 PDF | 오류 메시지와 "다른 파일 선택"을 보여 준다. v1은 암호 PDF를 지원하지 않는다고 알린다(D10). |
| 인쇄 취소 | 원상 복구한다 |
| 확장 재로드로 컨텍스트가 무효화됨 | 새로고침 안내를 보여 준다 |
| 작성자 키 처리기와 충돌 | 발표 중에만 capture 단계로 처리하고, 종료하면 리스너를 해제한다 |

**예상되는 초기 실패 (red)**
| 테스트 | 처음 실패 원인 |
|---|---|
| manifest-policy | `dist/manifest.json` 없음 (ENOENT) |
| convention-values | `src/shared/convention.ts`를 찾을 수 없음 |
| e2e parser | fixture 슬라이드 수가 `undefined` |
| e2e present | `.podium-current` 요소 없음 |
| print | 쪽 수 불일치. 1쪽이거나 내용이 넘쳐 n쪽보다 많다. |
| viewer | `#page-indicator` 없음 |
| package-contents | `release/*.zip` 없음 |
| no-remote-code | 처음에는 그냥 통과할 수 있다. 그래서 일부러 원격 코드를 넣은 음성 fixture(`tests/fixtures/remote-code`)를 탐지하는지 먼저 실패 → 통과로 확인한다. |

---

## 7. Heavy Path 선결 결정 목록과 위험 요소

### 선결 결정 (heavy-design에서 확정)

- **D1 규약 이름**
  - 접두사를 붙일지 정한다. 권장은 없음.
  - 노트 형식: `data-notes`와 `aside.notes` 둘 다 받는 것을 권장한다.
  - 덱 속성 위치: `<body>`를 권장한다.
  - `data-skip`을 v1에 포함할지 정한다.
- **D2 캔버스 규칙**: 높이 1080 고정이 권장안이다. 너비 1920 고정과 비교하고, 허용할 비율 형식을 정한다.
- **D3 주입 방식**: 콘텐츠 스크립트(권장). DOM을 바꾸지 않는 방법(클래스 토글이냐 노드 이동이냐)과 HUD Shadow DOM 적용을 정한다.
- **D4 노트 표시**: 발표자 창(권장)과 화면 위 오버레이 중 고른다. 창과 탭 사이 통신 경로(백그라운드 경유 port)도 정한다.
- **D5 최종 권한**: `activeTab`과 `scripting`이 기본이다. S2가 실패하면 `file:///*`를 추가할지 정한다.
- **D6 PDF 진입점**: 파일 선택과 드롭을 기본으로 하고, 현재 PDF 탭 열기는 S2 결과에 따른다. DNR과 webNavigation을 쓰지 않는다는 것을 확정한다.
- **D7 PDF.js 구성**: 버전 고정, WASM 포함 여부(`'wasm-unsafe-eval'`), sandbox와 quickjs 제외, cmaps와 standard_fonts 포함, 확장 페이지 CSP에 `connect-src` 제한을 추가할지.
- **D8 인쇄 CSS**: `@page` 단위(px 그대로냐 인치 환산이냐), 단계·전환·지연 로딩 이미지·고정 요소 처리, 팝업 안내 문구.
- **D9 빌드와 테스트**: esbuild, `tsc`, `node:test`, Puppeteer와 Chrome for Testing. DOM 테스트는 브라우저에서. 2주 버전 고정 규칙. entry 규칙은 `*.entry.ts`.
- **D10 기타**: UI 언어(한국어 단일이 권장안, `_locales` ko/en은 비교안), `minimum_chrome_version`(131이 후보, 추정 근거), 암호 PDF 미지원 여부, `storage` 권한이 필요 없다는 것 확정.
- **D11 스토어**: 개인정보 처리방침 호스팅 위치는 사용자가 판단할 일이라 `release-signoff`에서 받는다. 데이터 사용 공개 항목과 단일 목적 문구도 정한다.
- **D12 E2E 전략**: activeTab을 얻는 방법(S3의 `triggerExtensionAction`), 토글 OFF 경로를 `isAllowedFileSchemeAccess` 스텁으로 테스트할지, 사람이 확인할 항목 목록.

### 스파이크 질문 (spike-platform)

| 번호 | 질문 |
|---|---|
| S1 | 토글 ON 상태에서 activeTab 주입이 `file://` HTML에 되는가 (Puppeteer로 로드한 unpacked 확장의 기본 토글 상태도 확인) |
| S2 | activeTab만으로 확장 페이지가 `file://` PDF를 XHR로 읽을 수 있는가 |
| S3 | `triggerExtensionAction`이 activeTab과 팝업을 실제로 열어 주는가 |
| S4 | 액션 클릭 뒤 `requestFullscreen`이 되는가 |
| S5 | `page.pdf`에서 `@page size` px 값이 실제 쪽 크기로 어떻게 나오는가 |
| S6 | 기본 CSP와 최소 CSP에서 각각 PDF.js 워커와 WASM이 로드되는가 |
| S7 | dist 크기 |

### 위험 요소
1. **`file://` 토글 마찰.** 가장 큰 UX 위험이다. 완화책은 안내 페이지, http(s)/localhost 경로, PDF 파일 선택이다.
2. **토글을 바꾸면 확장이 다시 로드된다.** 열려 있던 뷰어나 발표자 탭이 닫힌다(PDF.js 주석 근거).
3. **작성자 CSS·JS와 충돌한다.** `transform`, `position: fixed`, 전역 키 처리기 등이 원인이 된다.
4. **인쇄 결과가 사용자 대화상자 설정에 좌우된다.** 배율, 여백, 배경 그래픽이 영향을 준다. `print-color-adjust`는 힌트일 뿐이다.
5. **PDF.js가 크다.** 심사 시간이 늘어날 수 있다. pdfjs-dist는 월 단위로 릴리스되므로 보안 업데이트를 따라가야 한다.
6. **심사 영향이 미확인인 항목이 있다.** `'wasm-unsafe-eval'`과, 필요해질 경우의 `file:///*`이다.
7. **E2E 기반이 최신 기능에 기대고 있다.** Puppeteer의 확장 API는 최근 기능이다. 정식판 Chrome에서는 `--load-extension`을 쓸 수 없어 사람이 확인하는 절차가 따로 필요하다.
8. **"Podium" 이름이 스토어에 이미 있을 수 있다**(A4). 신규 게시자 제한과 단일 목적 설명 문구도 위험 요소다.
9. **Chromium 소스 근거는 main 브랜치 기준이다.** Chrome 158 정식판과 같다는 것은 추정이다.
10. **Pota 작업 그래프.** Heavy 작업은 완료된 design 작업이 있어야 끝낼 수 있다. design보다 먼저 도는 작업은 light route로 두어야 한다(위 JSON에 반영). `triage-plan`의 route는 메인 에이전트가 처리한다.

LEARNINGS: Pota에서 design보다 먼저 끝나야 하는 작업을 `route: "heavy"`로 두면 순환 의존이 생긴다. 이런 작업은 light route로 둔다. 또 `goal verify --kind`는 여러 종류를 `|`로 구분한다.