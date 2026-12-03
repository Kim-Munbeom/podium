# 개인정보 탭 입력값

Chrome 웹 스토어 개발자 대시보드의 "개인정보" 탭에 붙여 넣을 값이다. 입력란의 구성(단일 목적, 선언한 권한마다 사유, 원격 코드 질문, 데이터 사용 공개)은 `docs/research/webstore-requirements.md`의 "확인됨" 항목을 따른다. 문구의 출발점은 `docs/research/heavy-design.md` 3장의 "권한별 스토어 제출용 사유 초안"이고, 코드와 대조해 사실과 어긋나는 표현을 고쳤다(아래 "초안에서 바꾼 점").

매니페스트(`src/manifest.json`)의 `permissions`는 `activeTab`, `scripting` 두 개다.

## 단일 목적

- 한국어: Podium은 슬라이드 발표 도구입니다. 슬라이드 규약을 따르는 HTML 문서를 발표 화면으로 보여 주고, 같은 문서를 슬라이드 하나가 한 쪽인 PDF로 인쇄 저장할 수 있게 하며, PDF 파일을 한 쪽씩 발표 화면처럼 보여 줍니다.
- English: Podium is a slide presentation tool. It presents an HTML document that follows a slide convention, lets the user print the same document to a PDF with one slide per page, and shows a PDF file one page at a time like a slide deck.

## 권한별 사유

### `activeTab`

- 한국어: 사용자가 툴바의 Podium 아이콘을 눌러 팝업을 열거나 단축키를 눌렀을 때, 그때의 현재 탭 하나에만 접근하기 위해 필요합니다. 그 탭의 슬라이드 HTML을 발표 화면으로 바꾸거나 PDF 인쇄용으로 준비하는 데 씁니다. 모든 사이트에 상시 접근하는 호스트 권한을 요청하지 않으려고 이 권한을 씁니다.
- English: Needed to access only the current tab at the moment the user opens the Podium popup from the toolbar icon or presses the keyboard shortcut. It is used to turn the slide HTML in that tab into a presentation, or to prepare it for printing to PDF. Podium uses this permission so that it does not have to request host permissions with standing access to any site.

### `scripting`

- 한국어: `activeTab`으로 접근이 허용된 탭의 최상위 프레임에, 확장 프로그램 패키지에 들어 있는 발표용 스크립트와 인쇄 준비용 스크립트 파일을 `chrome.scripting.executeScript`로 넣기 위해 필요합니다. 넣는 코드는 모두 패키지 안의 파일이며 원격에서 코드를 받지 않습니다.
- English: Needed to inject the presentation script and the print-preparation script, both bundled in the extension package, into the top-level frame of the tab granted by `activeTab`, using `chrome.scripting.executeScript`. All injected code is a file in the package; no code is fetched remotely.

## 호스트 권한

- 한국어: 선언하지 않습니다. 매니페스트에 `host_permissions`와 `optional_host_permissions`가 없습니다. 호스트 권한 전용 사유 입력란이 있는지는 조사 문서에 없으며(문서에 없음), 있다면 이 문장을 적습니다.
- English: Not declared. The manifest has no `host_permissions` and no `optional_host_permissions`.

## `commands` (권한이 아닌 매니페스트 키)

- 한국어: 단축키로 발표를 시작하고 끝내며 PDF 내보내기를 실행하기 위한 매니페스트 키입니다. 조사 문서는 선언한 권한마다 사유 입력란이 있다고만 적고 있으므로, 제출 화면에 이 키의 입력란이 있을 때만 이 문장을 적습니다.
- English: Manifest key for the keyboard shortcuts that start and stop a presentation and open the export-to-PDF flow. It is not a permission.

## 원격 코드

- 선택: "No, I am not using remote code." (아니요)
- 한국어: 아니요. 모든 JavaScript와 자산(PDF.js 포함)은 패키지에 들어 있고 실행 중에 코드를 내려받지 않습니다.
- English: No. All JavaScript and assets, including PDF.js, are included in the package, and no code is downloaded at run time.
- 근거: `tests/unit/no-remote-code.test.ts`(원격 코드와 외부 요청 문자열 탐지, 음성 fixture로 탐지기 확인), `tests/package/package-contents.test.ts`(ZIP 내용), E2E의 네트워크 기록(확장 자신의 출처, `file:`, `data:`, `blob:` 밖으로 요청이 없음).

## 쓰지 않는 권한

다음 권한은 매니페스트에 선언하지 않았고 쓰지 않는다. `tests/unit/manifest-policy.test.ts`가 권한 집합이 `{activeTab, scripting}`의 부분집합인지 확인한다.

- `storage`, `unlimitedStorage`: 선언하지 않았다. 설정이나 이어보기 기능이 없고 경과 시간은 메모리에서 센다(설계 D10).
- `tabs`: 선언하지 않았다. 발표자 창은 이 권한 없이 발표 탭과 연결된다(`tests/e2e/presenter.test.ts`).
- `host_permissions`, `optional_host_permissions`, `optional_permissions`, `<all_urls>`, `file:///*`: 선언하지 않았다(설계 D5).
- `webNavigation`, `declarativeNetRequest`, `downloads`, `debugger`, `contextMenus`, `sidePanel`, `notifications`, `cookies`, `history`: 선언하지 않았다.

## 데이터 사용 공개 (결정됨: 선택지 A)

**사용자가 2026-12-02에 "수집하는 데이터 없음"으로 체크하기로 정했다(`docs/store/release-checklist.md`). 아래는 결정의 근거로 남긴 두 선택지의 비교다.** 대시보드에는 수집하는 데이터 유형을 고르는 체크박스 그룹과 공개 진술을 지킨다고 인증하는 체크박스 그룹이 있다(확인됨). 체크박스의 구체적인 문구는 2026-12-03에 실제 대시보드 화면으로 확인했다(아래 "대시보드에서 확인된 문구").

사실 관계(코드로 확인):

- Podium은 사용자가 팝업 버튼이나 단축키로 실행한 순간, 현재 탭의 문서에서 슬라이드, 제목, 노트를 읽는다. 발표자 창을 열면 제목과 노트를 브라우저 안의 확장 프로그램 창으로 전달한다.
- PDF 보기는 사용자가 고르거나 끌어다 놓은 파일을 메모리에서 읽어 패키지에 든 PDF.js로 그린다.
- 어떤 내용도 저장하거나 기기 밖으로 보내지 않는다. `src/`에 네트워크 요청 API와 저장 API(`chrome.storage`, `localStorage`, `indexedDB`, `document.cookie`)를 쓰는 코드가 없다.

조사 문서의 근거(`docs/research/webstore-requirements.md`의 "개인정보 처리방침" 절):

- FAQ 2: "handle"은 대체로 사용자 데이터를 수집, 전송, 사용, 공유하는 것을 뜻한다. 예시 목록에 "Clipping or scraping content from a website that the user visits"가 있다.
- FAQ 5: 사용자 데이터를 다루지 않는 제품에는 사용자 데이터 정책상 특별하거나 새로운 의무가 없다.
- FAQ 3, 6, 14: 사용자 데이터를 다루는 제품은 처리방침을 게시해야 하고, 데이터를 기기 안에서만 처리하거나 저장해도 공개해야 한다.
- 방문한 페이지의 내용을 읽기만 하고 보내지 않는 확장이 "handle"에 해당하는지는 문서가 직접 다루지 않는다.

### 대시보드에서 확인된 문구 (2026-12-03, 사용자가 제공한 화면 캡처)

- 질문: "현재 또는 향후 사용자로부터 수집할 계획이 있는 사용자 데이터는 무엇인가요?" 체크박스 아홉 개: 개인 식별 정보, 건강 정보, 금융 및 결제 정보, 인증 정보, 개인적인 커뮤니케이션, 위치, 웹 기록, 사용자 활동, 웹사이트 콘텐츠(예: 텍스트, 이미지, 소리, 동영상, 하이퍼링크).
- 선택지 A는 아홉 개 모두 체크하지 않는 것이다. 선택지 B에서 고를 항목은 "웹사이트 콘텐츠"로 보인다.
- 인증 체크박스 세 개(세 가지 모두 체크해야 제출할 수 있다고 안내한다): 승인된 사용 사례를 제외하고 사용자 데이터를 제3자에 판매 또는 전송하지 않음, 항목의 전용 목적과 관련 없는 목적으로 사용자 데이터를 사용하거나 전송하지 않음, 신용도 판단 또는 대출을 위해 사용자 데이터를 사용하거나 전송하지 않음. 코드로 확인한 사실(`src/`에 네트워크 요청과 저장 API 없음)과 어긋나지 않는다. 체크는 사용자가 직접 한다.
- 이 양식의 내용은 항목 세부정보 페이지에 공개적으로 표시된다고 안내한다.

### 선택지 A: 수집하는 데이터 없음으로 체크

- 근거: Podium은 아무것도 저장하거나 전송하지 않는다. 조사 문서의 권장안이고, 설계 D11도 이 방향이었다.
- 함께 할 일: 처리방침(`docs/store/privacy-policy.md`)에 실행한 순간의 탭 내용과 고른 PDF를 브라우저 안에서만 처리한다는 사실을 적어 두고 그 URL을 제출한다.
- 위험: 페이지 내용을 읽는 것을 심사가 "사용"(FAQ 2의 scraping 예시)으로 보면, 공개 내용과 동작이 맞지 않는다는 이유로 거절될 수 있다.

### 선택지 B: 웹 페이지 내용을 사용하는 것으로 체크

- 근거: FAQ 2의 정의가 "사용"을 포함하고, FAQ 3과 14가 기기 안에서만 처리하는 경우에도 공개를 요구한다. 보수적으로 읽으면 실행한 탭의 내용을 읽는 것이 여기에 해당할 수 있다.
- 함께 할 일: 해당하는 데이터 유형의 체크박스를 고르고, 인증 항목과 처리방침에 "기기 안에서만 처리하고 저장하거나 전송하지 않는다"를 적는다. 고를 체크박스는 "웹사이트 콘텐츠"로 보인다(위의 확인된 문구).
- 위험: 스토어 페이지에 데이터를 다루는 것으로 표시되어 사용자가 수집이나 전송을 한다고 오해할 수 있다. 공개 항목이 늘어 이후 갱신 때마다 같은 공개와 인증을 유지해야 한다.

어느 쪽이든 처리방침 URL은 제출한다(설계 D11, 조사 문서 권장). 처리방침의 호스팅 위치도 사용자가 정한다(`docs/store/open-items.md`).

## 초안에서 바꾼 점

- `activeTab`: 초안의 "툴바 아이콘, 팝업 버튼 또는 단축키로 실행한 그 순간"을 "툴바 아이콘을 눌러 팝업을 열거나 단축키를 눌렀을 때"로 고쳤다. 매니페스트에 `default_popup`이 있어 아이콘을 누르면 팝업이 열리고, 접근은 팝업이 열릴 때 주어진다(`tests/e2e/helpers/extension.ts`의 `activate`, 실측 S3).
- `scripting`: 스크립트를 최상위 프레임에만 넣는다는 사실을 더했다(`src/background/run-mode.ts`의 `executeScript`는 `allFrames` 없이 `tabId`만 지정한다).
- 데이터 사용: 초안의 "수집하는 데이터 없음" 한 줄을 결정하지 않은 두 선택지로 바꿨다(이 작업의 지시). 이후 사용자가 선택지 A로 정했다.
