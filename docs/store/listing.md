# Chrome 웹 스토어 목록 자료

Podium 1.0.0의 스토어 "목록" 탭에 넣을 자료다. 한국어 본문이 게시 후보이고 영어는 초안이다. 게시 언어는 한국어만으로 정했다(2026-12-02, `docs/store/release-checklist.md`).

- 요건의 근거는 `docs/research/webstore-requirements.md`이며 그 문서의 "확인됨" 항목만 사실로 쓴다.
- 이 문서의 기능 설명은 `src/`의 코드와 `tests/`의 자동 테스트, `docs/review/ux-signoff.md`의 사람 확인으로 확인한 것만 적는다. 확인하지 않은 호환성, 성능 수치, 사용자 수 같은 주장은 넣지 않는다.

## 이름

```text
Podium: HTML 슬라이드 발표 · PDF 뷰어
```

매니페스트 `name`에서 온다. 업로드 뒤에는 대시보드에서 고칠 수 없다(확인됨).

2026-12-03에 사용자가 `Podium` 단독 이름 대신 설명어를 붙이기로 정했다. 스토어에서 `Podium`을 검색하면 같은 이름의 확장 프로그램이 많았기 때문이다. 툴바 툴팁(`action.default_title`)과 화면 안의 제품 이름은 짧은 `Podium`으로 유지한다.

## 요약

```text
규약에 맞춘 HTML을 슬라이드로 발표하고 PDF로 내보내며, PDF 파일을 슬라이드처럼 한 쪽씩 보여 줍니다.
```

- 매니페스트 `description`과 글자 그대로 같고 132자 이하다. `tests/unit/store-assets.test.ts`가 둘이 같은지 확인한다.
- 요약은 매니페스트 `description`에서 오고 업로드 뒤에는 대시보드에서 고칠 수 없다(확인됨). 그래서 아래 영어 요약 초안은 매니페스트를 바꾸기 전에는 스토어에 들어가지 않는다.

## 상세 설명 (한국어, 게시 후보)

```text
Podium은 HTML로 만든 슬라이드를 브라우저 탭에서 바로 발표하게 해 주는 Chrome 확장 프로그램입니다. 하나의 목적(슬라이드 발표)을 위해 세 가지를 합니다.

- 발표: 슬라이드 규약을 따르는 HTML 문서를 화면 크기에 맞춰 한 장씩 보여 주고 키보드로 넘깁니다. 발표자 창에서 노트, 다음 슬라이드 제목, 경과 시간을 봅니다.
- PDF로 내보내기: 같은 문서를 슬라이드 하나가 한 쪽인 PDF로 인쇄 저장할 수 있게 준비하고 Chrome 인쇄 창을 엽니다. 하나씩 나타나는 요소는 모두 펼쳐서 인쇄하고 노트는 인쇄하지 않습니다.
- PDF 보기: 고르거나 끌어다 놓은 PDF 파일을 한 쪽씩 화면에 맞춰 보여 줍니다.

사용법
1. 슬라이드 규약을 따르는 HTML 덱을 Chrome 탭에서 엽니다.
2. 툴바의 Podium 아이콘을 눌러 '발표 시작'을 고르거나 Alt+Shift+P(Mac은 Option+Shift+P)를 누릅니다.
3. → 또는 Space로 넘기고 Esc로 끝냅니다. 끝내면 페이지는 원래대로 돌아갑니다.

슬라이드 규약
슬라이드마다 <section class="slide">로 감싸면 됩니다. 노트, 하나씩 나타내기, 비율, 전환은 data- 속성으로 정합니다. Claude Code가 규약대로 덱을 만들게 하는 안내 문서(https://github.com/Kim-Munbeom/podium/blob/master/docs/spec/claude-code-guide.md)를 함께 제공합니다.

단축키
- Alt+Shift+P(Mac은 Option+Shift+P): 발표 시작과 종료
- PDF로 내보내기: 기본 키가 없으며 chrome://extensions/shortcuts에서 지정할 수 있습니다.
- 발표 중: → ↓ Space PageDown 다음, ← ↑ PageUp Shift+Space 이전, Home 처음, End 끝, P 발표자 창, F 전체화면, Esc 종료

개인정보
Podium은 데이터를 수집하거나 외부로 보내지 않습니다. 사용자가 실행한 순간의 탭 내용과 사용자가 고른 PDF 파일을 브라우저 안에서만 처리하며, 저장 권한(storage)을 쓰지 않고 쿠키도 쓰지 않습니다. 권한은 activeTab과 scripting 두 가지뿐이고 모든 사이트에 접근하는 호스트 권한을 요청하지 않습니다.

알려진 한계
- 로컬 HTML 파일(file://)을 쓰려면 확장 프로그램 세부정보에서 '파일 URL에 대한 액세스 허용'을 켜야 합니다. PDF 보기에는 필요 없습니다.
- chrome:// 페이지와 웹 스토어 페이지에서는 쓸 수 없습니다. 슬라이드는 페이지의 최상위 프레임에 있어야 하며 iframe 안의 슬라이드는 대상이 아닙니다.
- 암호가 걸린 PDF는 열 수 없습니다.
- PDF로 내보낼 때 슬라이드 밖 body 바로 아래의 글자는 숨길 수 없어 첫 쪽을 밀어낼 수 있습니다. 슬라이드 안의 position: fixed 요소는 모든 쪽에 반복됩니다. iframe의 지연 로딩과 작성자가 만든 인쇄용 숨김 규칙(@media print)은 처리하지 않습니다.
- video, iframe, canvas가 PDF에 어떻게 나오는지는 확인하지 않았습니다. 인쇄 창에서 배율이나 여백을 바꾼 경우도 확인하지 않았습니다.
- 다른 프로그램이 만든 PDF의 색과 한글 글꼴은 사람이 확인하지 않았습니다.
- 화면에 나오는 문구는 한국어뿐입니다. Chrome 147 이상이 필요합니다.
```

## 상세 설명 영어 초안 (English draft)

```text
Podium is a Chrome extension for presenting HTML slides right in a browser tab. It does three things for one purpose, slide presentation.

- Present: shows an HTML document that follows the slide convention one slide at a time, scaled to the window, and moves through it with the keyboard. A presenter window shows the notes, the next slide title, and the elapsed time.
- Export to PDF: prepares the same document so that each slide becomes one page and opens the Chrome print dialog. Step-by-step elements are all shown in the printout and notes are not printed.
- View PDF: shows a PDF file that you choose or drop, one page at a time, fitted to the window.

How to use
1. Open an HTML deck that follows the slide convention in a Chrome tab.
2. Click the Podium toolbar icon and choose "Start presentation", or press Alt+Shift+P (Option+Shift+P on Mac).
3. Move with → or Space and press Esc to finish. The page returns to how it was.

Slide convention
Wrap each slide in <section class="slide">. Notes, step-by-step reveal, aspect ratio, and transitions are set with data- attributes. A guide (https://github.com/Kim-Munbeom/podium/blob/master/docs/spec/claude-code-guide.md) explains how to have Claude Code write decks that follow the convention.

Keyboard shortcuts
- Alt+Shift+P (Option+Shift+P on Mac): start or stop the presentation
- Export to PDF: no default key; you can assign one at chrome://extensions/shortcuts.
- While presenting: → ↓ Space PageDown next, ← ↑ PageUp Shift+Space previous, Home first, End last, P presenter window, F full screen, Esc stop

Privacy
Podium does not collect data or send anything off the device. It processes the content of the tab at the moment you run it, and the PDF file you choose, only inside the browser. It does not use the storage permission or cookies. It uses only the activeTab and scripting permissions and does not request host permissions for any site.

Known limitations
- Local HTML files (file://) need "Allow access to file URLs" turned on in the extension details. View PDF does not need it.
- Podium cannot run on chrome:// pages or Chrome Web Store pages. Slides must be in the top-level frame; slides inside an iframe are not supported.
- Password-protected PDFs cannot be opened.
- When exporting to PDF, text placed directly under body outside the slides cannot be hidden and may push the first page. position: fixed elements inside a slide repeat on every page. Lazy-loaded iframes and the author's own print-hiding rules (@media print) are not handled.
- How video, iframe, and canvas come out in the PDF has not been checked, nor has changing the scale or margins in the print dialog.
- Colors and Korean fonts of PDFs made by other programs have not been checked by a person.
- The interface text is Korean only. Chrome 147 or later is required.
```

영어 상세 설명의 "Start presentation"은 실제 버튼 문구('발표 시작')를 옮긴 것이다. UI는 한국어뿐이므로 영어 목록을 게시하면 화면 문구와 설명이 다르다는 점을 사용자가 판단한다.

## 카테고리 후보

- 카테고리 값 목록은 조사 문서에 없다(`docs/research/webstore-requirements.md`, "문서에 없음"). 제출 화면의 실제 목록에서 하나를 고른다.
- 고르는 기준: Podium의 단일 목적은 슬라이드 발표이고, 문서를 보여 주고 PDF로 내보내는 작업 도구다. 제출 화면의 목록에 생산성이나 도구 성격의 항목이 있으면 그것이 후보다. 목록에 무엇이 있는지는 확인하지 않았다.
- 최종 선택은 사용자가 한다(`docs/store/open-items.md`).

## 언어

- v1의 UI와 스토어 등록 언어는 한국어 단일이다(계획서 A11, 설계 D10). `_locales`를 쓰지 않는다.
- 영어 초안은 위에 두었으나 게시하지 않는다(사용자 결정, 2026-12-02).

## 이미지

| 항목 | 파일 | 요건 (`docs/research/webstore-requirements.md`) |
|---|---|---|
| 스토어 아이콘 | `src/icons/icon-128.png` (ZIP 안의 `icons/icon-128.png`) | 128×128 PNG, 그림 96×96, 사방 16px 투명 여백(확인됨) |
| 스크린샷 | `store/screenshots/01-present.png` ~ `05-onboarding.png` (5장) | 1~5장, 1280×800(확인됨). 알파 없는 24비트 PNG로 만든다(형식 요건은 미확인) |
| 작은 프로모션 타일 | `store/promo-tile-440x280.png` (`node store/make-promo-tile.mjs`로 `store/icon.svg`에서 만든다) | 440×280, 알파 없는 24비트 PNG 또는 JPEG. 조사 문서는 선택이라 했으나 2026-12-03 대시보드에서 이 칸에만 "선택사항" 표시가 없어 만들어 두었다. |
| 마키 프로모션 타일 | 만들지 않았다 | 선택 항목(대시보드에 "선택사항" 표시 확인) |

스크린샷은 `node scripts/screenshots.mjs`가 `dist`를 로드한 Chrome for Testing에서 데모 덱(`examples/demo-deck.html`)으로 실제 화면을 캡처해 만든다. 순서와 내용:

1. `01-present.png`: 발표 화면. 데모 덱 3번 슬라이드에서 단계 세 개를 모두 펼친 상태와 아래쪽 HUD.
2. `02-presenter.png`: 같은 순간의 발표자 창(노트, 다음 슬라이드 제목, 단계, 경과 시간).
3. `03-popup.png`: 툴바 팝업. 실제 팝업을 2배로 캡처해 단색 배경 가운데에 놓았다.
4. `04-viewer.png`: PDF 보기. 데모 덱을 Podium의 인쇄 준비 경로로 만든 PDF의 7쪽.
5. `05-onboarding.png`: 설치 직후 열리는 안내 페이지.
