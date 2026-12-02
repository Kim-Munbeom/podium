# Podium

Podium은 HTML로 만든 슬라이드를 브라우저 탭에서 바로 발표하게 해 주는 Chrome 확장 프로그램(Manifest V3)이다.

- **발표**: 슬라이드 규약을 따르는 HTML 문서를 화면 크기에 맞춰 한 장씩 보여 주고 키보드로 넘긴다. 발표자 창에서 노트, 다음 슬라이드 제목, 단계, 경과 시간을 본다.
- **PDF로 내보내기**: 같은 문서를 슬라이드 하나가 한 쪽인 PDF로 인쇄 저장할 수 있게 준비하고 Chrome 인쇄 창을 연다. 단계 요소는 모두 펼치고 노트는 인쇄하지 않는다.
- **PDF 보기**: 고르거나 끌어다 놓은 PDF 파일을 한 쪽씩 화면에 맞춰 보여 준다.

화면 문구는 한국어뿐이고 Chrome 147 이상이 필요하다(`src/manifest.json`의 `minimum_chrome_version`).

## 슬라이드 규약

슬라이드마다 `<section class="slide">`로 감싸면 된다. 노트(`aside.notes`, `data-notes`), 하나씩 나타내기(`data-step`), 비율(`data-aspect`), 전환(`data-transition`), 제외(`data-skip`)는 `data-` 속성으로 정한다.

- 규약 전체: [`docs/spec/convention.md`](docs/spec/convention.md)
- Claude Code가 규약대로 덱을 만들게 하는 안내(`CLAUDE.md`나 스킬에 붙여 넣는 용도): [`docs/spec/claude-code-guide.md`](docs/spec/claude-code-guide.md)
- 예제 덱: [`examples/demo-deck.html`](examples/demo-deck.html)

## 설치 (개발자 모드)

스토어에 게시하기 전에는 빌드한 폴더를 압축해제된 확장 프로그램으로 로드해 쓴다.

1. 의존성을 설치하고 빌드한다. 의존성 버전은 `package-lock.json`에 고정되어 있다(예: `npm ci`). 빌드 결과는 `dist/`에 생긴다.

   ```sh
   npm run build
   ```

2. Chrome에서 `chrome://extensions`를 열고 개발자 모드를 켠 뒤, 압축해제된 확장 프로그램 로드로 `dist` 폴더를 고른다.
3. 설치하면 안내 페이지가 열린다.

**로컬 HTML 파일(`file://`)을 발표하거나 내보내려면** 확장 프로그램 세부정보에서 '파일 URL에 대한 액세스 허용'을 켜야 한다. 꺼져 있을 때 실행하면 팝업이 안내와 설정 열기 버튼을 보여 준다. 안내 페이지에서도 현재 상태와 설정 열기 버튼을 볼 수 있다. 토글을 바꾸면 확장 프로그램이 다시 로드되어 열려 있던 Podium 탭이 닫히므로 덱 페이지를 새로고침한 뒤 다시 실행한다. PDF 보기는 파일을 직접 고르거나 끌어다 놓으므로 이 토글이 필요 없다.

## 사용법

툴바의 Podium 아이콘을 누르면 팝업에 버튼 세 개가 나온다.

| 버튼 | 하는 일 |
|---|---|
| 발표 시작 | 현재 탭의 덱을 발표 화면으로 바꾼다. |
| PDF로 내보내기 | 인쇄를 준비하고 Chrome 인쇄 창을 연다. 인쇄 창에서 대상은 'PDF로 저장', 배율은 기본값으로 둔다. 여백과 머리글·바닥글은 자동으로 꺼진다. |
| PDF 보기 | PDF 뷰어 탭을 연다. 파일을 고르거나 창에 끌어다 놓는다. |

단축키:

- `Alt+Shift+P`(Mac은 `Option+Shift+P`): 발표 시작과 종료
- PDF로 내보내기: 기본 키가 없다. `chrome://extensions/shortcuts`에서 지정할 수 있다.
- 단축키로 실행하지 못하면 툴바 아이콘에 `!`가 붙고, 아이콘에 마우스를 올리면 이유가 보인다.

발표 중 키(PDF 뷰어도 같은 키를 쓰되 단계와 발표자 창은 없고, 뷰어에는 종료 키가 없어 `Esc`는 전체화면 해제에만 쓴다):

| 동작 | 키 |
|---|---|
| 다음 | `→` `↓` `Space` `PageDown` (남은 단계가 있으면 단계부터) |
| 이전 | `←` `↑` `PageUp` `Shift+Space` |
| 처음, 끝 | `Home`, `End` |
| 발표자 창 | `P` |
| 전체화면 | `F` |
| 종료 | `Esc` (전체화면 중에는 두 번) |

발표를 끝내거나 인쇄 창을 닫으면 페이지는 시작 전 상태로 돌아간다.

## 권한과 개인정보

- 권한은 `activeTab`과 `scripting` 두 가지다. 호스트 권한은 선언하지 않았다. 사용자가 팝업을 열거나 단축키를 누른 순간의 현재 탭 하나에만, 패키지에 든 발표용과 인쇄 준비용 스크립트를 넣는다.
- 데이터를 수집하거나 기기 밖으로 보내지 않는다. 원격 코드가 없고 PDF.js도 패키지에 들어 있다. 저장 권한(`storage`)과 쿠키를 쓰지 않는다.
- 스토어 제출용 자료: [`docs/store/permissions.md`](docs/store/permissions.md)(권한 사유, 데이터 공개 선택지), [`docs/store/privacy-policy.md`](docs/store/privacy-policy.md)(개인정보 처리방침), [`docs/store/listing.md`](docs/store/listing.md)(목록 설명), [`docs/store/open-items.md`](docs/store/open-items.md)(사용자가 정할 항목).

## 알려진 한계

- `chrome://` 페이지와 웹 스토어 페이지에서는 쓸 수 없다. 슬라이드는 최상위 프레임에 있어야 하며 `iframe` 안의 슬라이드는 대상이 아니다.
- 암호가 걸린 PDF는 열 수 없다. PDF 뷰어는 파일 선택과 끌어다 놓기로만 열며, 이미 열린 PDF 탭에서 바로 열지 않는다.
- PDF로 내보내기:
  - 슬라이드 밖 `body` 바로 아래의 텍스트는 숨길 수 없어 첫 쪽을 밀어낼 수 있다.
  - 슬라이드 안 `position: fixed` 요소는 모든 쪽에 반복된다.
  - `iframe`의 `loading="lazy"`와 작성자의 `@media print` 숨김 규칙은 처리하지 않는다.
  - `video`, `iframe`, `canvas`의 인쇄 결과, 인쇄 창에서 배율이나 여백을 바꾼 경우는 측정하지 않았다.
  - `display:none`으로 숨긴 슬라이드를 보여 준다는 경고는 인쇄 창이 닫힌 뒤에 오므로, 그 전에 팝업이 닫히면 보이지 않는다.
- 발표: 작성자가 Podium보다 먼저 `window`의 capture 단계에 건 `keydown` 처리기는 막을 수 없다. http(s) 페이지의 보안 정책(CSP)이 Podium이 넣는 스타일에 주는 영향은 측정하지 않았다.
- 단축키 실패 표시 `!`는 단축키로 다시 성공할 때만 지워지므로 팝업으로 성공해도 남을 수 있다.
- 사람이 아직 확인하지 않은 것: 정식판 Chrome에서 '파일 URL에 대한 액세스 허용'이 꺼진 상태의 안내, 데모 덱이 아닌 실제 덱, 다른 프로그램이 내보낸 PDF의 색과 한글 글꼴, 실제 ICC 프로필의 색 정확도. JBIG2 이미지가 든 PDF는 테스트하지 못했다.

## 개발

이 저장소의 명령은 Node v24.21.0에서 실행해 확인했다. 테스트는 Node가 `.ts`를 바로 실행하는 기능(타입 제거)에 기대므로 Node 24 계열을 쓴다.

| 명령 | 하는 일 |
|---|---|
| `npm run build` | `scripts/build.mjs`로 `src/`를 `dist/`에 빌드한다. 환경변수 `PODIUM_OUT_DIR`로 저장소 최상위의 다른 `dist*` 폴더에 빌드할 수 있다. |
| `npm run typecheck` | `tsc --noEmit`. `src/`만 검사한다. |
| `npm test` | 빌드, 단위 테스트(`tests/unit`), E2E(`tests/e2e`)를 차례로 실행한다. |
| `npm run package` | `dist`를 다시 빌드하고 제출용 ZIP `release/podium-<버전>.zip`을 만든다. `THIRD_PARTY_NOTICES.md`를 함께 넣는다. |
| `npm run package:verify` | `package` 뒤에 ZIP 내용과 ZIP을 풀어 로드하는 테스트(`tests/package`)를 실행한다. |

- E2E와 `package:verify`는 Puppeteer로 화면이 있는 Chrome for Testing 창을 띄운다. 실행하는 동안 창이 잠깐씩 열리고 닫힌다.
- 새 기기에서는 npm이 `puppeteer`의 설치 스크립트를 실행하지 않아 브라우저가 내려받아지지 않을 수 있다. 그때는 `npx puppeteer browsers install chrome`을 실행한다.

스토어 자료를 다시 만드는 명령(`package.json`에 등록하지 않았다):

- `node store/make-icons.mjs`: `store/icon.svg`로 `src/icons/icon-{16,32,48,128}.png`를 만든다. 헤드리스 Chrome을 쓴다. 설계 의도는 [`store/icon-notes.md`](store/icon-notes.md).
- `node scripts/screenshots.mjs`: 먼저 `npm run build`를 한 뒤 실행한다. `dist`를 로드한 Chrome for Testing 창에서 데모 덱으로 실제 화면을 캡처해 `store/screenshots/`에 1280×800 PNG 5장을 만든다.
- `node --test tests/unit/store-assets.test.ts`: 스크린샷 크기, 아이콘 크기와 투명 여백, 문서의 요약과 권한 사유, 자리표시자를 확인한다.

## 라이선스

Podium은 MIT 라이선스로 배포한다. 전문은 [`LICENSE`](LICENSE)에 있다.

Podium 패키지에 들어 있는 서드파티 구성요소(PDF.js와 그 자산)의 고지는 [`THIRD_PARTY_NOTICES.md`](THIRD_PARTY_NOTICES.md)에 있다.
