# Plan: podium-extension

## Plan Phase

- Initial: decision-complete for `triage-plan`; not implementation-ready.
- Finalized: triage 완료. 작업 로드맵과 테스트 계약은 구현 가능한 수준으로 확정했다. 단, 선결 결정 D1~D12는 `heavy-design`에서 확정하며, 그 설계와 계획 리뷰(`planReview`)가 승인되기 전에는 구현 작업(`scaffold` 이후)을 시작하지 않는다. 플랫폼 스파이크(`spike-platform`)는 설계 입력을 만드는 선행 작업이다.
- Codex UI synchronization: Claude Code 환경이므로 `update_plan`과 `create_goal`은 사용할 수 없다. 저장소 goal만 사용한다.

## Goal

규약에 맞춰 작성된 HTML 슬라이드를 발표 모드로 보여 주고, PDF로 내보내며, PDF 파일을 슬라이드처럼 한 페이지씩 보여 주는 Chrome 확장 프로그램(MV3) `Podium`을 만든다. Chrome 웹 스토어에 제출할 수 있는 상태(패키지와 등록 자료)까지 준비한다.

- Goal ID: `goal-podium-extension`
- Plan ID: `plan-podium-extension`
- Runtime resources: `pota://` resources resolved by the installed Pota version.
- Completion criteria (advisory): 세 기능이 로컬 Chrome에서 동작하고, 매니페스트 권한이 허용 범위를 넘지 않으며, 제출용 ZIP 패키지와 등록 자료 초안이 준비된다.
- Required goal evidence: `finalReview`
- Terminal state: `completed`, `paused`, `blocked`, or `cancelled`.

## Request Brief

- Original request: "요즘 클로드 코드로 슬라이드를 많이 만드는데 HTML로 만드는 경우가 많습니다. 그래서 크롬 확장 프로그램으로 슬라이드를 만들어주는 프로그램을 만드려고 하는데 어떤가요?" / "특정한 형식으로 만든 HTML을 슬라이드 발표를 할 수 있게 만들어주고 PDF로 내보내기도 가능하고 PDF를 발표 슬라이드처럼 보여주는 그런 것들 등이 있으면 좋겠어요." / "1번은 data 속성까지 사용하고는 것으로 하고 2번은 크롬 확장 프로그램으로 스토어에 등록해볼까 합니다." / "pota-plan으로 계획 세워주고 프로젝트 이름은 추천해주세요."
- Interpreted outcome: 규약 HTML 발표, PDF 내보내기, PDF 슬라이드 뷰어를 하나의 목적("슬라이드 발표 도구")으로 묶은 MV3 확장 프로그램이 스토어 제출 직전 상태로 준비되어 있다. 규약 스펙 문서와 Claude Code용 규약 안내 문서(스킬 또는 CLAUDE.md 문구)가 함께 있다.
- End state: local change (제출용 패키지와 등록 자료 초안까지). 스토어 제출과 게시는 사용자가 직접 진행한다.
- Scope: 규약 스펙, 발표 모드, PDF 내보내기(인쇄 CSS 기반), PDF 뷰어(PDF.js 번들), 첫 실행 안내(`file://` 접근 허용), 제출용 패키지, 등록 자료 초안(설명, 권한 사유, 개인정보 선언 초안).
- Non-scope: 슬라이드 생성(LLM 호출), PPTX 내보내기, 슬라이드 편집 기능, 클라우드 공유, 실제 스토어 제출과 게시.
- Prior records: none: 신규 저장소이며 `MEMORY.md`와 과거 계획이 없다. 상위 디렉터리의 다른 프로젝트는 무관하다.
- Real-world observations: Claude Code가 만든 HTML 슬라이드는 만든 뒤의 발표와 내보내기가 불편하다. `file://` 페이지에서 확장 프로그램이 동작하려면 사용자가 확장 프로그램 설정에서 "파일 URL에 대한 액세스 허용"을 직접 켜야 한다. 확장 프로그램이 없는 사람에게 HTML을 보내면 발표 모드를 쓸 수 없으므로 공유는 PDF로 보완한다. 스토어 정책: 개발자 등록비 $5, 2단계 인증 필수, 단일 목적 선언, MV3 원격 코드 금지, 신규 게시자는 게시 가능 수 2개 제한 (출처: Chrome for Developers 문서, 세션 내 검색). 호스트 권한 심사 기준은 미확인이다.
- Verification split:
  - Machine-verifiable (How open to AI): 규약 파서 결과(슬라이드 수, 노트, 속성 추출), 내보낸 PDF의 페이지 수와 크기, PDF 뷰어의 페이지 이동, 매니페스트 권한 목록이 허용 목록을 넘지 않는지 검사, 원격 코드 로딩 부재 검사.
  - Human-judged (observation aid + approvalGate): 발표 모드의 가독성과 전환 느낌, 첫 실행 안내 문구, 스토어 설명과 스크린샷. 샘플 슬라이드 데모 페이지를 관찰 보조 수단으로 두고 `approvalGate` 작업으로 사용자 승인을 받는다.
- Assumptions:
  - A1 (confirmed): 규약은 `section.slide` 기반이며 `data-` 속성(노트, 전환, 레이아웃 힌트 등)까지 지원한다. 속성이 없어도 동작해야 한다. 출처: 사용자 답변.
  - A2 (confirmed): Chrome 웹 스토어 공개를 목표로 한다. 출처: 사용자 답변.
  - A3 (confirmed): 확장 프로그램은 LLM을 호출하지 않는다. 출처: 사용자의 범위 설명(생성이 아닌 발표, 내보내기, PDF 보기).
  - A4 (inferred): 프로젝트 이름은 `Podium`, 디렉터리는 `<repo>`이다. 사용자가 추천을 요청했고 대안을 제시하지 않았으므로 추천안을 채택했다. 스토어 이름 중복은 제출 시 확인한다.
  - A5 (inferred): 빌드는 TypeScript(erasable 문법만 사용)와 esbuild 단독이며, 프레임워크 없이 바닐라 DOM으로 만든다. triage 권장안이고 최종 확정은 `heavy-design`(D9)에서 한다. 근거: `docs/research/triage-report.md` 4장.
  - A6 (inferred): 기본 캔버스는 높이 1080px 고정이며 너비는 `data-aspect`에서 계산한다(기본 16:9는 1920×1080). 확정은 D2에서 한다.
  - A7 (evidence): `activeTab`은 `file://` 페이지에서 사용자의 "파일 URL에 대한 액세스 허용" 토글이 켜져 있어야 주입할 수 있다. 출처: Chromium 소스 `active_tab_permission_granter.cc` L202-206(main 브랜치 기준, Chrome 158 정식판과 같다는 것은 추정).
  - A8 (evidence): 정식판 Chrome은 137부터 `--load-extension`을 지원하지 않는다. 자동 E2E는 Puppeteer의 Chrome for Testing으로 돌리고, 사람의 확인은 `chrome://extensions`의 "압축해제된 확장 프로그램 로드"로 한다. 출처: triage 보고서 1장(실측과 Chromium 확장 그룹 공지).
  - A9 (inferred): 스토어 제출용 개인정보 처리방침의 호스팅 URL과 Podium 자체 라이선스는 사용자가 판단할 사항이므로 `release-signoff` 승인 게이트에서 받는다. 이 결정은 되돌리기 쉬워서 지금 묻지 않는다.
  - A10 (inferred): v1에서는 현재 PDF 탭에서 Podium 버튼으로 바로 여는 기능을 만들지 않고, `file:///*` 호스트 권한도 넣지 않는다. 뷰어는 파일 선택과 드롭만 지원한다. 설계 문서 6장 Q1의 권장안이며, 사용자가 이의를 제기하지 않았으므로 진행한다. 되돌리려면 `file:///*`를 매니페스트에 더하고 정책 테스트와 사유 문구를 함께 고쳐야 하며 재심사가 필요하다.
  - A11 (inferred): v1의 UI와 스토어 등록 언어는 한국어 단일이다(`_locales` 미사용, 문자열은 모듈별 `strings.ts`에 모은다). 설계 문서 6장 Q2의 권장안이며 영어 초안은 `store-listing`에서 함께 만든다.
- Implicit requirements: 외부 전송과 데이터 수집이 없음을 매니페스트와 코드에서 검증한다. 권한 최소화(`file://`과 사용자 실행 시점 접근 중심)와 권한별 사유 문서를 만든다. 규약 스펙 문서, Claude Code용 규약 안내, README, 개인정보 처리 방침 초안, 스토어 등록 자료 초안은 동반 산출물이다. PDF.js 라이선스(Apache 2.0) 고지를 패키지에 포함한다.
- Open questions: none (규약 세부 이름과 값은 AI 위임 영역이며 `heavy-design`에서 결정한다).
- Steering log:
- Current request (as of S0): 규약 HTML을 발표 모드로 보여 주고 PDF로 내보내며 PDF를 슬라이드처럼 보여 주는 Chrome 확장 프로그램 `Podium`(MV3, `data-` 속성 규약 포함)을 만들어 스토어 제출 직전 상태까지 준비한다.

## Whole Work

- Outcome: 위 Interpreted outcome과 같다.
- Affected surfaces: 신규 저장소 전체. 규약 스펙 문서, 매니페스트와 권한, 콘텐츠 스크립트(규약 파서, 발표 런타임), 인쇄 CSS와 내보내기 흐름, PDF 뷰어 페이지(PDF.js 번들), 첫 실행 안내, 빌드와 패키징, 테스트, 스토어 등록 자료.
- Task classification (triage 후 확정): 플랫폼 스파이크 → Heavy 설계와 계획 리뷰 → 골격 → 규약 파서 → (발표 런타임, PDF 내보내기, PDF 뷰어 병렬) → 발표자 창 → 진입점 연결 → (UX 승인, 패키징) → 스토어 자료 → 릴리스 승인 → 최종 리뷰. 상세는 `## Module Tasks`에 있다.
- Sub-tasks, if needed: 없음. 작업마다 모듈 수용 검증과 표면 통합 검증 두 가지로 확인할 수 있는 크기로 나누었다.
- Handoff files: `docs/research/triage-report.md`(조사 결과), `docs/research/platform-spike.md`(스파이크 결과, `heavy-design`의 입력), `docs/spec/convention.md`(규약 스펙, 이후 모든 기능 작업의 입력).

## Memory Inputs

- `MEMORY.md` (비어 있음)
- `docs/memory/<domain>.md`: none
- Related completed plans: none related

## Model Guidance

- Applied model family: Claude.
- Referenced guidance:
  - `pota://docs/model-guidance/README.md`
  - `pota://docs/model-guidance/claude.md`
- Rationale: 이 저장소에는 시작 때 승격된 메모리가 없었다. 마감 때 `docs/memory/`에 노트 세 개를 승격했다(`Memory promotion` 참조).
- Role-specific adjustment: 없음.
- User-visible response and artifact locale: OS locale(한국어).

## Reasoning Effort Profile

- Heavy Path: planning/review=`high`, implementation=`high`, final verification/review=`xhigh`.
- 세션 메인 모델은 `claude-sonnet-5-5`(balanced)이며 Heavy Path이므로 `triage-plan`과 최종 리뷰는 stronger 이상으로 위임한다.
- Requested model (`triage-plan`): `opus` (stronger)
- Effective model: `opus (claude-opus-5-5)`
- Requested reasoning effort (`triage-plan`): `high`
- Effective reasoning effort: `high` (host option으로 전달됨)
- 기능 구현 작업은 모두 `opus`/`high`(Heavy 구현), 스파이크는 `sonnet`/`medium`(Light), `heavy-design`은 `fable`/`high`, 계획 리뷰는 `opus`/`high`, 최종 리뷰는 `opus`/`xhigh`로 요청한다. 디스패치마다 `model`과 `effort`를 호스트 옵션으로 전달하고 `goal assign`으로 기록한다.

## Complexity Triage

- Selected path: Heavy Path (planning checkpoint에서 확정).
- Selection rationale: 신규 디렉터리와 신규 아키텍처, 외부 스토어 제출 전제, 사용자의 신중한 접근 의도가 겹친다.
- Checkpoint ledger:
  - Request checkpoint: Heavy (provisional). 근거는 신규 프로젝트, 권한과 정책 설계, 규약이라는 신규 추상화. 불확실한 점은 호스트 권한 심사 기준과 PDF.js의 MV3 번들 방식.
  - Planning checkpoint: Heavy 유지. 신규 신호는 없고 기존 신호(신규 디렉터리, 신규 규약 추상화)가 그대로 유효하다. 권한 설계는 `activeTab`과 `scripting`으로 좁혀졌고 외부 통신은 없다. 근거는 `docs/research/triage-report.md` 2, 5~7장.
  - Code checkpoint (`spike-platform`, 2026-12-02): route `light` 유지. 대상은 신규 디렉터리 `spikes/platform`과 `docs/research/platform-spike.md`뿐이며 기존 파일, 호출자, 테스트가 없다. 스파이크는 패키지에서 제외되는 실측용 코드이고 새 Heavy 신호는 없다. 의존성은 `spikes/platform/package.json`에 격리해 설치하고, Chrome for Testing은 Puppeteer가 저장소 밖 캐시에 내려받는다(사용자 승인 완료: "시작하세요").
  - Code checkpoint (`scaffold`, 2026-12-02): route `heavy` 유지. `heavy-design`은 `designRecord`와 `planReview`(approve, claude-opus-5-5) 증거로 완료되었다. 대상 파일은 모두 신규(루트 `package.json`, `tsconfig.json`, `scripts/build.mjs`, `src/manifest.json`, `src/background`, `src/icons`, 단위·E2E 테스트와 하네스)이며 기존 파일, 호출자, 테스트가 없다(`spikes/platform`은 별도 패키지이고 손대지 않는다). 새 Heavy 신호는 없고, 외부 상태 변경은 사용자가 승인한 npm 의존성 설치뿐이다. 테스트 계약(요구사항 R7, 불변 조건 I6, 실패 모드)은 이 계획서 `## Test Contract`와 `docs/research/heavy-design.md` 3장을 따른다.
  - Code checkpoint (`convention-parser`와 `pdf-viewer`, 2026-12-02): 두 작업 모두 route `heavy` 유지. `scaffold`가 완료되어 빌드(`scripts/build.mjs`, `PODIUM_OUT_DIR`), 하네스(`tests/e2e/helpers`), 매니페스트가 존재한다. `convention-parser`의 대상은 `docs/spec`, `src/shared/convention.ts`, `tests/unit/convention-values.test.ts`, `tests/e2e/parser.test.ts`, `tests/fixtures/decks`, `examples/demo-deck.html`이고, `pdf-viewer`의 대상은 `src/viewer`, `tests/e2e/viewer.test.ts`, `tests/fixtures/pdf`이다. `writeScope`가 겹치지 않으며 서로의 산출물에 의존하지 않는다(파서는 확장 없이 일반 페이지에서 `bundleForPage`로 검증하고 뷰어는 `pdfjs/` 복사본만 쓴다). 새 Heavy 신호는 없다. 병렬 작업은 `PODIUM_OUT_DIR=dist-<작업 ID>`로 빌드하고 `goal verify`는 오케스트레이터가 직렬로 실행한다.
  - Code checkpoint (`present-runtime`과 `print-export`, 2026-12-02): 두 작업 모두 route `heavy` 유지. `convention-parser`가 완료되어 `parseDeck`(`src/shared/convention.ts`)과 규약 문서(`docs/spec/convention.md`), 덱 fixture 14개가 존재한다. 기존 파일 중 이 작업이 읽기만 하는 것은 `convention.ts`와 `tests/e2e/helpers`, `tests/fixtures/decks`이고 수정하지 않는다. `present-runtime`의 대상은 `src/content/present`, `src/shared/navigation.ts`, `src/shared/messages.ts`, `tests/unit/navigation.test.ts`, `tests/e2e/present.test.ts`이고, `print-export`의 대상은 `src/content/print`, `tests/unit/print-css.test.ts`, `tests/e2e/print.test.ts`이다. 모두 신규 파일이고 `writeScope`가 겹치지 않으며 서로의 모듈을 import하지 않는다. 새 Heavy 신호는 없다. 두 작업의 E2E가 headful 브라우저를 동시에 띄우므로 각자 `PODIUM_OUT_DIR=dist-<작업 ID>`로 빌드하고, `goal verify`는 오케스트레이터가 직렬로 실행한다. `print.start`는 실제 인쇄 대화상자를 열기 때문에 E2E에서는 호출하지 않고 주입한 `print` 함수로 순서만 검증한다(실제 대화상자는 사람 확인 4번).
  - Code checkpoint (`presenter-view`, 2026-12-02): route `heavy` 유지. `present-runtime`이 완료되어 `src/content/present`(세션, 키, HUD), `src/shared/navigation.ts`, `src/shared/messages.ts`(`podium/present`만 정의)가 존재한다. 이 작업은 기존 파일을 확장한다: `src/content/present`(P 키, HUD 버튼, 포트 서버, 방송), `src/shared/messages.ts`(발표자 메시지 타입), `src/background`(`podium/open-presenter` 처리기와 등록, 현재 `service-worker.entry.ts`는 빈 `onClicked` 리스너 하나). 신규는 `src/presenter`와 `tests/e2e/presenter.test.ts`이다. 호출자는 `present-runtime`의 `tests/e2e/present.test.ts`뿐이며 이 테스트는 수정하지 않고 회귀 검증에 쓴다. 설계 D4의 미확인 사항(`tabs.connect`가 `tabs` 권한 없이 되는지)을 E2E로 확인한다. 새 Heavy 신호는 없다.
  - Code checkpoint (`entry-wiring`, 2026-12-02): route `heavy` 유지. 선행 네 작업이 모두 완료되어 `present.js`, `print.js`, `viewer`, `presenter`와 `open-presenter.ts`가 존재한다. 현재 `src/manifest.json`에는 `default_popup`과 `commands`가 없고 `service-worker.entry.ts`는 `onClicked` 빈 리스너와 `open-presenter` 등록뿐이다. 이 작업이 바꾸는 기존 파일은 `src/manifest.json`, `service-worker.entry.ts`, `src/shared/messages.ts`, `src/content/print/types.ts`(타입을 `messages.ts`로 이전)이고 신규는 `src/background`의 `inject-failure.ts`, `run-mode.ts`, `handle-command.ts`, `src/popup`, `src/onboarding`과 테스트 셋이다. 하네스 `activate`는 이미 `default_popup`이 있으면 팝업 타깃을 닫도록 되어 있어 기존 E2E 네 파일이 팝업 추가 뒤에도 통과해야 한다(회귀 검증). 서비스 워커 경유 주입(팝업 → SW → `executeScript`)은 S3에서 측정하지 않았으므로 E2E로 확인하고, 실패하면 S3의 팝업 직접 주입 경로로 바꾸되 결정을 보고한다. `print.start`는 E2E에서 실제 대화상자를 열기 때문에 서비스 워커의 `chrome.tabs.sendMessage`를 감싸 인자만 기록한다. 토글 OFF는 Puppeteer로 만들 수 없으므로 `classifyInjectionFailure` 단위 테스트가 맡는다. 새 Heavy 신호는 없다(권한 구성은 불변).
  - Code checkpoint (`package-build`, 2026-12-02): route `heavy` 유지. `entry-wiring`이 완료되어 확장의 모든 기능과 매니페스트가 최종 형태다. 현재 `package.json`에는 `build`, `typecheck`, `test:unit`, `test:e2e`, `test`뿐이고 `package`와 `package:verify`가 없으며, `scripts/package.mjs`, `THIRD_PARTY_NOTICES.md`, `tests/package`, `tests/unit/no-remote-code.test.ts`, `tests/fixtures/remote-code`는 모두 신규다. 기존 파일 중 이 작업이 바꾸는 것은 `package.json`(스크립트 두 개 추가)뿐이고 `scripts/build.mjs`는 읽기만 한다(바꿔야 하면 보고). ZIP은 시스템 `zip`(`/usr/bin/zip`)을 쓰므로 새 의존성이 없다. 알려진 입력: `present.js`에 SVG 네임스페이스 문자열 `http://www.w3.org/2000/svg`가 있고(요청이 아니므로 탐지기가 허용해야 한다), `pdfjs/`에는 문서 링크용 `https://` 문자열이 있어 탐지기는 `pdfjs/`를 `node_modules` 원본 해시 일치로 대신한다(설계 5.3). 새 Heavy 신호는 없다. 외부 상태 변경은 없고 `release/`에 로컬 ZIP만 만든다.
  - Code checkpoint (`store-listing`, 2026-12-02): route `heavy` 유지. `ux-signoff`와 `package-build`가 완료되어 확장 코드와 ZIP이 확정이다. 이 작업의 산출물은 대부분 신규(`docs/store`, `store`, `scripts/screenshots.mjs`, `README.md`, `tests/unit/store-assets.test.ts`)이고 바꾸는 기존 파일은 `src/icons`의 임시 아이콘 네 개뿐이다(`scaffold`가 만든 자리표시자). 등록 요건은 `docs/research/webstore-requirements.md`(공식 문서를 독립된 두 번 읽어 대조)를 따른다: 아이콘은 128×128 PNG에 96×96 그림과 사방 16px 투명 여백, 스크린샷은 1~5장 1280×800, 프로모션 타일은 선택. 처리방침은 만들되 데이터 항목 공개 체크는 사용자 판단 항목이다. 외부 상태 변경은 없다(업로드, 게시, 호스팅 없음). 스크린샷은 데모 덱만 쓰고 개인 정보를 넣지 않는다. 처리방침의 연락처와 개발자 이름, Podium 라이선스는 사용자가 정하므로 명시적 자리표시자로 둔다. 새 Heavy 신호는 없다.
  - Code checkpoint (이후 Heavy 작업): 구현 작업은 각 보고서와 Evidence 항목에 변경 범위를 기록했다. `store-listing`은 위 체크포인트에 있다. `ux-signoff`는 코드 변경이 없었고, `release-signoff`는 승인 기록과 아이콘 PNG 교체(사용자 의견 반영)였으며, `final-review`는 읽기 전용 리뷰 뒤 문서 수정과 테스트 하나(`tests/unit/no-storage-api.test.ts`) 추가였다. 모두 새 Heavy 신호는 없었다.
- Heavy Path signals checked:
  - New directory/module/layer: 해당 (신규 프로젝트)
  - New domain model/service/abstraction: 해당 (슬라이드 규약, 파서)
  - Security/auth/session: 해당 없음 (인증 없음). 단, 권한 설계와 개인정보 선언이 보안 인접 항목이다.
  - External API/message queue/payment: 해당 없음 (외부 통신 금지가 제약)
  - DB schema/migration: 해당 없음
  - Concurrency/transaction/cache invalidation: 해당 없음
  - Cross-domain refactor: 해당 없음
  - Explicit extra-care signal: 해당 없음
- Heavy Path trigger, if selected: 신규 디렉터리/모듈과 신규 추상화.
- Pre-implementation decisions (`heavy-design`이 확정해야 한다. 상세와 권장안은 `docs/research/triage-report.md` 7장):
  - D1 규약 이름(접두사 여부, 노트 형식, 덱 속성 위치, `data-skip` 포함 여부)
  - D2 캔버스 규칙(높이 1080 고정과 너비 1920 고정 비교, 비율 형식)
  - D3 주입 방식(콘텐츠 스크립트 권장, DOM 비변경 방식, Shadow DOM HUD)
  - D4 노트 표시(발표자 창 권장)와 창과 탭 사이 통신 경로
  - D5 최종 권한(`activeTab`+`scripting`, S2 실패 시 `file:///*` 추가 여부)
  - D6 PDF 진입점(파일 선택과 드롭 기본, DNR과 `webNavigation` 미사용 확정)
  - D7 PDF.js 구성(버전 고정, WASM 포함 여부와 `'wasm-unsafe-eval'`, sandbox와 quickjs 제외)
  - D8 인쇄 CSS(`@page` 단위, 단계·전환·지연 로딩·고정 요소 처리, 팝업 안내 문구)
  - D9 빌드와 테스트(esbuild, `tsc`, `node:test`, Puppeteer, 2주 버전 고정 규칙, entry 규칙)
  - D10 기타(UI 언어, `minimum_chrome_version`, 암호 PDF 미지원, `storage` 권한 불필요 확정)
  - D11 스토어(개인정보 처리방침 호스팅 위치, 데이터 사용 공개, 단일 목적 문구)
  - D12 E2E 전략(activeTab 획득 방법, 토글 OFF 경로 테스트 방식, 사람이 확인할 항목)
- Plan review (Heavy only): approve (claude-opus-5-5). `## Heavy Design`의 `Plan review:` 줄에 기록했다.

## Agent Assignments

| Task | Agent | Route | model | dispatch effort |
| --- | --- | --- | --- | --- |
| `triage-plan` | general-purpose (완료) | light | opus (claude-opus-5-5) | high |
| `spike-platform` | `pota:worker` | light | sonnet | medium |
| `heavy-design` | general-purpose (읽기 전용 설계) | heavy | fable | high |
| 계획 리뷰 (`heavy-design`의 `planReview`) | general-purpose (읽기 전용) | heavy | opus | high |
| `scaffold`, `convention-parser`, `present-runtime`, `print-export`, `pdf-viewer`, `presenter-view`, `entry-wiring`, `package-build`, `store-listing` | `pota:worker` | heavy | opus | high |
| `ux-signoff`, `release-signoff` | 사용자 승인 게이트(`approvalGate`) + 피드백 반영은 `pota:worker` | heavy | opus | high |
| `final-review` | 읽기 전용 리뷰어 | heavy | opus | xhigh |

## Tool Readiness

- Detected stack: `toolcheck`는 `Detected stacks: none`(신규 저장소). 계획된 스택은 TypeScript, esbuild, Node 24(`node:test`), Puppeteer(Chrome for Testing).
- Toolcheck command: `node "<pluginRoot>/scripts/pota.mjs" toolcheck --root "<repo>"` (종료 코드 0)
- Required LSP/symbol tools: TypeScript 언어 서버는 `typescript` 개발 의존성으로 갖춘다(`scaffold`).
- Required typecheck/lint/verification tools: `tsc --noEmit`, `node --test`, Puppeteer E2E. 린터는 사용하지 않는다(Rule: 의존성 최소화).
- 실측한 환경: Node `v24.21.0`, npm `11.19.0`, `zip`/`unzip` 있음, Google Chrome 정식판 `158.0.8127.108`(`--load-extension` 미지원), bun 없음(불필요).
- Missing tools: `toolcheck` 기준 없음. 프로젝트 의존성은 아직 설치하지 않았다.
- Install approval: not asked. 프로젝트 의존성(`pdfjs-dist@6.5.438`, `esbuild@0.28.2`, `typescript@7.0.2`, 공개 2주 이상 지난 `puppeteer`와 `@types/chrome`)과 Chrome for Testing 내려받기(약 수백 MB)는 외부 네트워크와 디스크를 쓰는 변경이므로, 사용자가 구현 착수를 승인할 때 함께 확인한다.
- Install/bootstrap commands proposed: `npm install --save-exact pdfjs-dist@6.5.438`, `npm install --save-dev --save-exact esbuild@0.28.2 typescript@7.0.2 puppeteer@<2026-11-18 이전 버전> @types/chrome@<공개 2주 이상 지난 버전>`, 필요 시 `npx puppeteer browsers install chrome`. 실행 시점은 `spike-platform`(스파이크용)과 `scaffold`(정식)이다.
- Tool blockers: 없음.

## Execution Guardrails

- Test contract first: 규약 파서, 내보내기, 뷰어, 매니페스트 검사를 자동 테스트로 정의한다.
- Dry-run or check mode before external-state mutation: 스토어 제출은 범위 밖이므로 외부 상태 변경은 없다. 패키징은 ZIP 내용 목록 확인으로 검증한다.
- Verification loop budget: two passes per task by default.

## Module Tasks

### Task 0: planned triage and plan finalization

- Task ID: `triage-plan`
- Initial status: `active`
- Route: `light` (Heavy 설계는 이 작업 이후 `goal replan`으로 추가하는 `heavy-design`이 맡는다).
- Contract: 이 초안의 조사 범위와 Heavy 기준을 실행하고, 이 문서와 로드맵을 구현 가능한 수준으로 갱신한다. 규약 `data-` 속성 후보, 빌드 방식, 권한 구성, PDF.js 연동 방식을 조사해 작업 분할(`dependsOn`, `writeScope`, 테스트 계약)까지 확정한다.
- Result: `docs/research/triage-report.md`(조사 결과 전체)를 근거로 이 문서를 갱신했다.
- Required evidence records:
  - `planArtifact`
  - `triageDecision`

### 이후 작업 로드맵 (`goal replan --steer none`으로 반영)

작업 정의 JSON은 `docs/research/triage-report.md` 5장에 있으며 `triage-plan`을 제외하고 그대로 사용한다. `spike-platform`의 `dependsOn`만 `["triage-plan"]`으로 둔다. 모든 작업은 `moduleAcceptance`(모듈 수용 검증)와 `surfaceIntegration`(표면 통합 검증) 두 가지로 확인한다. 설계 작업만 `designRecord`와 `planReview`를 쓴다.

| 작업 ID | 요약 | 선행 작업 | 승인 게이트 | 병렬 가능 |
| --- | --- | --- | --- | --- |
| `spike-platform` | 플랫폼 실측 S1~S7 (`file://` 주입, 확장 페이지의 `file://` 읽기, Puppeteer `activeTab`, 전체화면, 인쇄 PDF 크기, PDF.js CSP와 WASM, 번들 크기) | `triage-plan` | 없음 | 아니오 |
| `heavy-design` | 선결 결정 D1~D12 확정, 계획 리뷰 | `spike-platform` | 없음 | 아니오 |
| `scaffold` | npm/TS/esbuild 빌드, 최소 매니페스트, 서비스 워커, pdfjs 자산 복사, 매니페스트 정책 테스트, E2E 하네스 | `heavy-design` | 없음 | 아니오 |
| `convention-parser` | 규약 스펙 문서, Claude Code 안내, 파서, 덱 fixture, 데모 덱 | `scaffold` | 없음 | `pdf-viewer`와 병렬 가능 |
| `present-runtime` | 확대·축소, 키 이동, 단계 표시, 전환, 해시 동기화, HUD, 종료 시 원복 | `convention-parser` | 없음 | `print-export`, `pdf-viewer`와 병렬 |
| `print-export` | `@page` 크기, 슬라이드별 쪽 나눔, 단계 전부 표시, 노트와 HUD 숨김, 인쇄 후 원복 | `convention-parser` | 없음 | `present-runtime`, `pdf-viewer`와 병렬 |
| `pdf-viewer` | 파일 선택, 드롭, 화면 맞춤 한 쪽 보기, 키 이동, 전체화면(`F` 키), 오류 처리 (`?file=` 없음, D6) | `scaffold` | 없음 | `present-runtime`, `print-export`와 병렬 |
| `presenter-view` | 발표자 창(노트, 다음 제목, 경과 시간, 양방향 동기화) | `present-runtime` | 없음 | `print-export`, `pdf-viewer`와 병렬 |
| `entry-wiring` | 팝업 3개 동작, 단축키, 파일 URL 액세스 안내 페이지, 주입 실패 안내 | 위 4개 기능 작업 | 없음 | 아니오 |
| `ux-signoff` | 데모 덱으로 가독성, 전환 느낌, 안내 문구 사람 승인과 피드백 반영 | `entry-wiring` | 있음 | `package-build`와 병렬 |
| `package-build` | 제출용 ZIP, 서드파티 라이선스 고지, 원격 코드·외부 통신 부재 검사 | `entry-wiring` | 없음 | `ux-signoff`와 병렬 |
| `store-listing` | 설명, 단일 목적, 권한 사유, 개인정보 처리방침, README, 스크린샷 자동 생성, 아이콘 | `package-build`, `ux-signoff` | 없음 | 아니오 |
| `release-signoff` | 스토어 설명, 스크린샷, 아이콘, 처리방침 URL, 라이선스 사람 승인 | `store-listing` | 있음 | 아니오 |
| `final-review` | 최종 독립 리뷰(요구사항, 권한, 정책, 증거 대조), `goal finish` | `release-signoff` | 없음 | 아니오 |

작업별 검증 명령과 `Tests:` 증거 문구는 `docs/research/triage-report.md` 5장의 표를 따른다. 승인 게이트는 작업 시작 전에 사람의 승인을 받는 장치이므로, 사람이 볼 자료(데모 덱, 스토어 자료)는 앞 작업에서 미리 만든다.

## Heavy Design

설계 전문(결정별 근거와 기각한 대안, 규약 v1 스펙, 확정 매니페스트, 아키텍처, 로드맵 변경 JSON, 리뷰 확인 사항)은 `docs/research/heavy-design.md`에 있고, 구현 작업은 그 문서를 따른다. 이 절에는 확정 결정의 요약만 둔다.

- Design model: 요청 `fable`(host option, effort `high`), 실제 보고 모델 ID `claude-sonnet-5-5`. 호스트가 요청과 다른 모델로 실행했을 가능성이 있고 원인은 확인하지 못했다. 정책에 따라 결과를 유지하고 재디스패치하지 않았으며, 그 대신 독립 계획 리뷰에 설계 전체를 의심하며 읽도록 요청한다. `Model substitution:` 기록은 `## Evidence`에 있다.

| 결정 | 확정 내용 (근거) |
| --- | --- |
| D1 규약 이름 | 접두사 없는 `data-aspect`, `data-transition`, `data-title`, `data-notes`, `data-skip`, `data-step`과 `section.slide`, `aside.notes`. 덱 속성은 `<body>`에만 둔다. `data-podium-*`는 런타임 상태용으로 예약하며 작성자는 쓰지 않는다. v1 속성 집합은 동결한다. |
| D2 캔버스 | 높이 1080px 고정, 너비 `round(1080×W/H)`, 비율 `W:H`(정수 1~9999, 1:4~4:1), 기본 16:9. 근거: 실측 S5. |
| D3 주입 | `scripting.executeScript({files})`로 최상위 프레임에만 주입한다. `content_scripts`는 두지 않는다. DOM 노드를 옮기거나 복제하지 않고 `data-podium-*` 속성, `<style>` 1개, 닫힌 Shadow DOM HUD만 추가하며 종료 시 모두 원복한다. |
| D4 노트 | 발표자 창(`windows.create` 확장 페이지)에서만 보여 준다. 발표자 창이 `tabs.connect`로 콘텐츠 스크립트에 직접 포트를 연다. 상태의 권위는 콘텐츠 스크립트 하나다. |
| D5 권한 | `permissions: ["activeTab","scripting"]`만 쓴다. `host_permissions`와 `optional_host_permissions`는 없다. 근거: 실측 S1, S2. |
| D6 PDF 진입점 | 파일 선택과 드롭만 지원한다. `?file=`, 현재 PDF 탭에서 열기, 자동 가로채기, DNR, `webNavigation`은 만들지 않는다. 근거: 실측 S2. |
| D7 PDF.js | `pdfjs-dist@6.5.438` 현대 빌드를 원본 바이트 그대로 복사한다. `useWasm:false`와 `*_nowasm_fallback.js`를 쓰고 `.wasm`, sandbox, quickjs는 제외한다. CSP 키는 두지 않는다(기본 CSP). 근거: 실측 S6, S7. 되돌림 조건: 색 어긋남 또는 사용자 요구. |
| D8 인쇄 | `@page { size: <W>px <H>px; margin: 0 }`, 첫 슬라이드를 뺀 슬라이드에 `break-before: page`, 단계 전부 표시, 전환과 애니메이션 끄기, 지연 로딩 이미지는 임시로 `eager`. 근거: 실측 S5. |
| D9 빌드와 테스트 | TypeScript(erasable만), esbuild 단독, 바닐라 DOM, `node:test`, Puppeteer와 Chrome for Testing. 정확한 버전 고정. entry는 `src/**/*.entry.ts`. |
| D10 기타 | UI 한국어 단일, `minimum_chrome_version: "147"`(`scaffold`가 BCD로 도출한 확정값. 결정 요인은 `Math.sumPrecise`이며 설계 초안의 145는 정정함), 암호 PDF 미지원, `storage` 권한 불필요, 단축키 `start-presentation`(`Alt+Shift+P`)과 `export-pdf`. |
| D11 스토어 | 처리방침 본문은 `docs/store/privacy-policy.md`로 만들고 호스팅 위치는 `release-signoff`에서 사용자가 정한다. 데이터 수집 없음, 원격 코드 없음. 단일 목적 문구와 권한 사유는 설계 문서 3장 초안을 쓴다. |
| D12 E2E | `enableExtensions:true` 뒤 `installExtension`, 서비스 워커는 `waitForTarget`. 인쇄 E2E의 `outerHTML` 우회는 `scaffold` 실측(headful과 새 headless 모두 `page.pdf` 가능, `tests/e2e/helpers/findings.md`)으로 불필요해졌고, 확장이 설치된 브라우저에서 바로 `page.pdf`를 만든다. 토글 OFF는 순수 함수 `classifyInjectionFailure`의 단위 테스트와 사람 확인으로 나눈다. 전체화면은 `F` 키에서 호출하고, 기본 테스트는 `document.fullscreenElement`를 단언하지 않는다. |

### 설계가 일으킨 로드맵 변경

작업 정의 JSON은 `docs/research/heavy-design.md` 5.2장, 바뀌는 검증 명령은 5.3장이다. 이 계획서의 `## Module Tasks` 표는 이 변경을 반영해 읽는다.

- `scaffold`: 최종 형태 매니페스트(팝업 없이 `action.onClicked`), pdfjs 선별 복사, `build-output` 테스트, `installExtension` 기반 E2E 하네스를 맡는다. `.npmrc`와 `tests/unit/build-output.test.ts`를 `writeScope`에 더한다.
- `present-runtime`: `src/shared/messages.ts`를 처음 만든다.
- `pdf-viewer`: `?file=`을 만들지 않고 `tests/fixtures/pdf`를 더한다.
- `entry-wiring`: `inject-failure` 단위 테스트와 `messages.ts` 확장을 맡고, 팝업과 `commands`를 추가한다.
- `ux-signoff`: 수정 범위를 `src/content/present`, `src/viewer`, `src/popup`, `src/onboarding` 전체로 넓힌다.
- 나머지 작업의 `dependsOn`과 `writeScope`는 바뀌지 않는다. `package-contents`에는 `.wasm` 부재, `*_nowasm_fallback.js`와 `LICENSE_*` 존재, `THIRD_PARTY_NOTICES.md` 존재 단언을 더한다.

### 사용자 질문 항목 (권장안으로 진행, 되돌리기 가능)

- Q1: 현재 PDF 탭에서 바로 여는 기능을 v1에서 포기한다(`file:///*` 권한을 넣지 않는다). A10으로 기록했다.
- Q2: v1 UI와 스토어 등록 언어는 한국어 단일이다. A11로 기록했다.

### 계획 리뷰 반영 결정 (리뷰어 NOTES 1~14 중 구현에 영향을 주는 것)

- **최소 Chrome 버전 도출(NOTES 2):** `"145"`는 잠정값이었고 `scaffold`의 도출 결과 `"147"`로 확정했다(결정 요인 `Math.sumPrecise`, Chrome 147. 도출 표는 `tests/unit/manifest-policy.test.ts` 주석). `scaffold`가 현대 pdfjs 빌드가 폴리필 없이 호출하는 API 전체(`Map.prototype.getOrInsertComputed`, `Promise.try`, `Math.sumPrecise`, `Uint8Array.prototype.toHex`, `Uint8Array.fromBase64`, `URL.parse`, Iterator helpers)의 최소 버전을 BCD로 확인해 그 최댓값으로 정하고, 도출 근거를 `manifest-policy` 주석에 남긴다. `pdfjs-dist`를 올릴 때도 다시 도출한다.
- **검증 명령 형태(NOTES 3):** `goal verify`는 셸 없이 argv로 실행하므로 `&&`를 쓰는 검증 명령은 `sh -c "..."`로 감싼다. 이 계획서와 설계 문서의 `npm run build && node --test ...` 표기는 그렇게 읽는다. `--watch`에서는 생성 산출물(`dist*/`, `release/`, `store/`)을 뺀다(L5).
- **`manifest-policy`와 `dist`(NOTES 4):** `manifest-policy`는 `src/manifest.json`만 읽는다. `dist`에 파일이 있는지 보는 단언(`service_worker`, `default_popup`, 아이콘)은 `build-output.test.ts`로 옮긴다. 둘 다 `scaffold`의 `writeScope` 안이다.
- **병렬 빌드 경합(NOTES 5, 6):**
  - `scripts/build.mjs`는 환경변수 `PODIUM_OUT_DIR`(기본 `dist`)을 따르고 `.gitignore`는 `dist*/`를 제외한다. 병렬 작업은 `dist-<작업 ID>`에 빌드한다.
  - 병렬 작업의 `goal verify`는 오케스트레이터가 직렬로 실행한다.
  - `npm test`는 빌드를 먼저 한다(`npm run build`, 단위 테스트, E2E 순서). `release/*.zip`에 의존하는 `package-contents` 테스트는 `tests/package/`로 옮기고 `npm run package:verify`(`package` 뒤 `node --test tests/package`)로만 실행한다. `no-remote-code`는 `tests/unit/`에 둔다. 따라서 `package-build`의 `writeScope`에 `tests/package`를 더하고, `release-signoff`와 `final-review`의 검증 명령에 나온 `tests/unit/package-contents.test.ts`는 `tests/package/package-contents.test.ts`로 읽는다.
- **`writeScope` 보강(NOTES 7):** `entry-wiring`에 `tests/unit/handle-command.test.ts`를, `ux-signoff`에 `src/presenter`를 더한다.
- **인쇄와 발표의 조율(NOTES 8):** `entry-wiring`의 서비스 워커가 인쇄 시작 전에 `podium/present`의 `stop`을 먼저 보낸다. `podium/print` 메시지 타입은 `print-export`가 `src/content/print/types.ts`에 정의하고, `entry-wiring`이 `src/shared/messages.ts`로 옮긴다.
- **pdfjs 무결성(NOTES 10):** `build-output`은 `pdf.min.mjs`와 `pdf.worker.min.mjs`만이 아니라 복사한 `pdfjs/` 파일 전체를 `node_modules` 원본의 sha256과 비교한다. HUD는 확장 자산을 쓰지 않고 인라인 SVG만 쓴다(`web_accessible_resources` 부재 단언 유지, NOTES 12).
- **인쇄 E2E 임시 파일(NOTES 11):** `outerHTML` 임시 저장은 `fs.mkdtemp(os.tmpdir())` 아래에 두고 끝나면 지운다. `scaffold` 하네스는 먼저 headful에서 `page.pdf`가 되는지, 새 headless에서 확장이 로드되는지를 시도해 결과를 기록한다. 되면 우회 절차를 쓰지 않는다.
- **되돌림 조건(NOTES 13):** TS 7에서 `erasableSyntaxOnly`가 안 되면 5.9 계열로 내리고 기록한다(D9). 서비스 워커 경유 주입이 실패하면 팝업 직접 주입으로 바꾼다(S3 측정 경로). `pdfjs-dist` 버전을 올리면 `minimum_chrome_version`을 다시 도출한다. `'wasm-unsafe-eval'` 또는 `file:///*`를 나중에 넣을 때는 정책 테스트, 사유 문구, `package-contents` 단언을 함께 바꾼다.
- **추가한 미확인 사항:** `window.print()`를 팝업이나 단축키로 시작한 직후 콘텐츠 스크립트에서 호출할 수 있는지(사용자 활성화, 팝업이 닫히는 시점)는 측정하지 않았다. `entry-wiring`의 E2E와 사람 확인 4번(인쇄 대화상자)이 덮는다.
- **설계 문서 정정:** `docs/research/heavy-design.md` 8행은 실측이 모두 headful이라고 적었으나 S5는 확장 없는 headless 보조 브라우저에서 측정했다(`docs/research/platform-spike.md` 9행). 결론은 같다.
- **운영 사항(NOTES 14):** 의존성 설치와 Chrome for Testing 내려받기는 사용자가 "시작하세요"로 승인한 범위(`pdfjs-dist`, `esbuild`, `typescript`, `puppeteer`, `@types/chrome`)다. `ux-signoff`와 사람 확인에 쓸 실제 덱 3종과 외부 PDF 3종(Keynote, PowerPoint, Google Slides 내보내기)은 `ux-signoff` 시작 전에 사용자에게 요청한다.

Plan review: approve (claude-opus-5-5): 차단 사유 없음. 최소 Chrome 버전 근거 보강, 검증 명령의 셸 래핑, 병렬 빌드 경합을 구현 전에 정리할 것.

## Test Contract

요구사항 R1~R7, 불변 조건 I1~I7, 경계 조건, 실패 모드와 기대 동작, 예상되는 초기 실패는 `docs/research/triage-report.md` 6장에 있으며 각 기능 작업의 테스트 계약으로 쓴다. 단, 설계가 정정한 사항이 우선한다: R4에서 `?file=` 열기는 삭제했고(D6), 현재 슬라이드 표시는 `.podium-current` 클래스가 아니라 `data-podium-current` 속성이며(D3), 권한은 `{activeTab, scripting}`로 확정했다(D5). 핵심은 다음과 같다.

- 확장 코드는 자기 출처, `blob:`, `data:`, 사용자가 연 `file:` 밖으로 요청을 보내지 않는다(정적 검사와 E2E 네트워크 기록).
- 발표나 인쇄를 종료하면 문서의 `outerHTML`, 스크롤 위치, 작성자 클래스가 시작 전과 같다.
- 내보낸 PDF의 쪽 수는 표시 대상 슬라이드 수와 같고, 쪽 비율은 덱 비율과 같다.
- 매니페스트 권한은 `{activeTab, scripting}`의 부분집합이다(확정, A10). `host_permissions`는 없다.
- 원격 코드 탐지기는 음성 fixture(`tests/fixtures/remote-code`)를 먼저 탐지하는지 확인한 뒤 신뢰한다.

## Learnings

- L1 (triage-plan): Pota에서 `triage-plan`에 `goal assign --route heavy`를 붙이면 완료된 design 작업이 없어서 완료할 수 없다. `triage-plan`은 `light` route로 두고, Heavy 설계는 이 작업이 끝난 뒤 `goal replan`으로 추가한다. design보다 먼저 끝나야 하는 작업(예: `spike-platform`)도 `light`로 둔다.
- L2 (triage-plan): `goal verify --kind`로 증거 종류를 여러 개 넘길 때는 `|`로 구분한다(예: `"planArtifact|triageDecision"`). 쉼표로 넘기면 이름이 하나로 합쳐진 기록이 생겨 필수 증거로 인정되지 않는다.
- L3 (triage-plan): 서브에이전트는 `goal verify`와 완료 처리를 직접 시도하지 않게 프롬프트에 명시한다. 이번에는 초안에 대한 `plan check`가 증거로 기록되었고, 최종 응답에도 보고서 본문이 빠졌다. 보고서는 파일로 받는 것이 안전하다.

- L4 (spike-platform): 서브에이전트의 "검증 통과" 보고는 오케스트레이터가 `goal verify`로 기록하기 전에는 Pota가 증거로 인정하지 않는다. 출처: worker LEARNINGS.
- L5 (spike-platform): `run.mjs`처럼 산출물(문서, 결과 파일)을 매번 다시 쓰는 명령을 `goal verify`로 감쌀 때는 `--watch`에서 산출물을 빼고 소스만 지정해야 감시 지문이 어긋나지 않는다. 이번에는 `run.mjs`, `report.test.mjs`, `render-doc.mjs`, `ext`, `fixtures`, `package.json`만 감시했다.
- L6 (spike-platform): Puppeteer 25.18.1에서는 `launch({ enableExtensions: [경로] })`로 확장이 등록되지 않았고, `launch({ enableExtensions: true })` 뒤 `browser.installExtension(경로)`를 써야 했다. E2E 헬퍼는 `installExtension`을 쓴다. 출처: `docs/research/platform-spike.md` D12.

- L7 (heavy-design): pdfjs 현대 빌드의 최소 Chrome 버전은 `legacy/build`의 core-js 폴리필 주석 목록 전체를 기준으로 정해야 하며, 설계가 든 두 API만으로는 부족하다. 출처: 계획 리뷰 NOTES 2.
- L8 (heavy-design): `goal verify`는 `shell:false`로 argv를 실행하므로 `&&`가 들어간 명령은 `sh -c`로 감싼다. 출처: 계획 리뷰 NOTES 3(`pota-goal-evidence.mjs:55`).
- L9 (heavy-design): `subagent_type: "Plan"`으로 `model: "fable"`을 요청한 디스패치가 `claude-sonnet-5-5`로 실행되었다고 보고되었다. 같은 세션의 `general-purpose`는 `opus` 요청이 `claude-opus-5-5`로 실행되었다. 이후 Heavy 설계나 리뷰는 `general-purpose`로 디스패치하고 보고된 모델 ID를 확인한다.

- L10 (scaffold): `pdfjs-dist@6.5.438` 현대 빌드는 `Math.sumPrecise`(Chrome 147)를 워커 글꼴 경로에서 조건 없이 호출하므로 `minimum_chrome_version`은 147이다. 설계의 145는 틀렸다. 출처: worker 보고(legacy 폴리필 37개와 BCD 8.1.11 대조).
- L11 (scaffold): Puppeteer 25.18.1과 Chrome for Testing 157에서는 확장을 설치한 headful 브라우저와 새 headless 모두 `page.pdf`가 된다. 쪽 수를 세는 테스트 문서에는 `body { margin: 0 }`을 넣어야 빈 쪽이 생기지 않는다. 출처: `tests/e2e/helpers/findings.md`.
- L12 (scaffold): npm 11의 `allowScripts` 때문에 `puppeteer`의 `postinstall`(브라우저 내려받기)이 실행되지 않는다. 새 기기에서는 `npx puppeteer browsers install chrome`이 필요하다. 이번에는 스파이크 때 받아 둔 `~/.cache/puppeteer`의 157.0.8103.78을 그대로 썼다.
- L13 (scaffold): 서브에이전트에 호스트가 `Write`를 거부할 수 있다("Subagents should return findings as text"). 산출물이 마크다운 보고서면 오케스트레이터가 옮겨 적는다.
- L14 (pdf-viewer): pdfjs 6.5.438을 확장 페이지에서 쓰면 `useWorkerFetch`가 false라 자산 요청이 `page.on("request")`에 잡힌다. 표준 폰트는 `Symbol`과 `ZapfDingbats`일 때만 받는다. `isEvalSupported`와 `enableScripting`은 `getDocument`에서 효과가 없다. 취소한 `RenderTask`를 await하면 `RenderingCancelledException`으로 끝나므로 오류와 구분해 처리해야 한다. 출처: worker LEARNINGS.
- L15 (pdf-viewer): 검사용 `grep`에 PCRE 문법(`(?!`)을 쓰면 오류가 나고 `|| echo`가 "없음"을 잘못 출력한다. 종료 코드를 함께 출력하고 ERE만 쓴다.
- L16 (convention-parser): Pota SubagentStop 훅은 서브에이전트에게 증거 기록을 요구하지만 작업 지시는 `goal` 실행을 금지한다. worker 보고서는 통과 결과를 처음부터 "로컬 실행, Pota 미기록"으로 적어야 훅에 다시 막히지 않는다. 증거는 오케스트레이터가 `goal verify`로 다시 실행해 기록한다.
- L17 (convention-parser): 규약 값 해석 7건은 설계가 침묵한 부분을 worker가 엄격하게 구현하고 `docs/spec/convention.md`에 명시했다(빈 속성값은 경고, `data-skip`과 `data-step`은 공백을 자르지 않음, 제목은 비어 있지 않은 첫 `h1`~`h3`, 중첩 슬라이드의 속성은 읽지 않음, 자동 단계 키는 9999를 넘을 수 있음). 이후 작업은 이 문서를 규약의 기준으로 삼는다. 사용자가 다르게 정하면 `docs/spec/convention.md`와 `tests/unit/convention-values.test.ts`를 함께 고친다.
- L18 (print-export): Chrome이 만든 PDF를 pdfjs로 읽으면 공백이 `\x01`로 나오므로 텍스트를 비교할 때 공백과 제어 문자를 지운다. Chrome의 `tabs.sendMessage`는 응답하는 리스너가 없으면 거절하지 않고 `undefined`로 끝난다. Chrome은 `@page`의 `!important`를 존중하며, 작성자가 `<body>` 안에 둔 `@page`를 이기려면 필요하다. 슬라이드 높이가 쪽 높이와 같으면 `break-before` 제거를 E2E로 잡을 수 없으므로 단위 테스트가 이 규칙을 지킨다. `file://` 이미지는 너무 빨리 로드되어 이미지 대기를 검증할 수 없으므로 지연 응답과 무응답을 주는 로컬 http 서버를 쓴다.
- L19 (present-runtime): 닫힌 Shadow DOM은 CDP `DOM.getDocument({depth:-1, pierce:true})`로 읽고 `DOM.getBoxModel`과 `page.mouse.click`으로 누를 수 있다. 콘텐츠 스크립트의 리스너 수는 `DOMDebugger.getEventListeners`가 평가한 세계 기준이라 `origin: chrome-extension://<id>` 실행 컨텍스트에서 `window`를 평가해 세야 한다. `declare module "*.css"` 같은 전역 선언은 병렬 작업 사이에서 겹쳐 타입 검사를 깨므로 CSS를 TS 문자열로 두었다.
- L22 (presenter-view, 계약 변경 기록): (1) `P`는 이제 처리하는 키이므로 설계 2.4대로 `preventDefault`와 `stopImmediatePropagation`을 한다. `tests/e2e/present.test.ts`의 "처리하지 않는 키(P 포함)" 단언은 `P`가 미처리 키이던 시점의 것이라 낡았다. 해당 테스트의 `KeyP`를 미처리 키(`KeyQ`)로 바꾸고 제목에서 "P 포함"을 뺀다. `P`가 막히는 단언은 `tests/e2e/presenter.test.ts`에 둔다. 이것은 통과시키려고 약화하는 것이 아니라 키 분류가 바뀐 데 따른 계약 갱신이다. (2) 첫 발표자 창은 `focused:true`로 연다. worker가 `focused:false`를 쓴 이유는 하네스 `activate()`가 `lastFocusedWindow`의 활성 탭을 읽어 발표자 창이 남으면 이후 테스트가 깨지기 때문이었다. 제품 동작을 하네스에 맞추지 않고 `tests/e2e/helpers/extension.ts`의 `activate`가 활성화하려는 페이지의 탭을 직접 찾도록 고친다. 이를 위해 오케스트레이터가 `tests/e2e/present.test.ts`(한 곳)와 `tests/e2e/helpers/extension.ts`(`activate` 내부 조회)를 `presenter-view`의 수정 범위에 한시적으로 허용한다. 하네스를 고친 뒤 모든 E2E 파일이 그대로 통과해야 한다.
- L23 (presenter-view): `chrome.windows.getLastFocused()`와 `tabs.query`의 `lastFocusedWindow`는 OS의 맨 앞 앱과 무관하게 `windows.create({focused:true})`를 따라가므로 첫 창을 `focused:true`로 만들었는지는 이것으로 E2E에서 확인할 수 있다(다른 앱이 앞에 있으면 `windows.getAll`의 `focused`는 쓸 수 없다). `tabs` 권한이 없으면 `activeTab`이 부여된 탭과 확장 자신의 페이지만 `tab.url`이 보이므로, 창을 가리지 않는 `tabs.query({active:true})`에 URL을 맞춰 보는 것이 `activeTab` 부여 확인이 된다. `browser.uninstallExtension(id)`로 고아 콘텐츠 스크립트("Extension context invalidated")를 재현할 수 있다. 시크릿 차단 훅은 `keys.ts`라는 파일명이 들어간 Bash 명령도 막으므로 그 파일은 Edit 도구로 고친다.
- L24 (오케스트레이터): 검사용 `grep`에 PCRE 문법(`(?!`)을 또 썼다(L15 재발). `grep`을 쓰기 전에 ERE만 쓰는지 확인하고, 오류 메시지가 나오면 그 결과는 무효로 보고 다시 돌린다.
- L25 (entry-wiring): 발표 스크립트가 없는 탭에 `tabs.sendMessage`를 보내면 "Could not establish connection. Receiving end does not exist."로 거절된다(L18의 `undefined`는 리스너가 있지만 응답하지 않을 때다). `chrome://` 페이지 주입 오류는 "Cannot access a chrome:// URL"이다. 서비스 워커의 `chrome.tabs.sendMessage`는 `worker.evaluate`에서 대입으로 감쌀 수 있어 `window.print()` 없이 인쇄 흐름을 검증할 수 있다. 팝업이 `window.close()`하면 Puppeteer에서 팝업 타깃이 사라진다. 로컬 http 덱에는 `<link rel="icon" href="data:,">`를 넣어야 favicon 404 콘솔 오류가 생기지 않는다. 서비스 워커 경유 주입(팝업 → SW → `executeScript`)은 `file://`와 `http://127.0.0.1`에서 모두 동작했고, `127.0.0.1` 덱은 `activeTab`만으로 주입된다(D12 미측정 항목 해소). `default_popup`과 `onInstalled` 온보딩을 더한 뒤에도 기존 E2E 71개는 하네스를 고치지 않고 통과했다.
- L26 (replan 사고, 오케스트레이터): `goal replan --tasks`는 "바뀌는 작업만 덧붙이는" 명령이 아니라 **완료되지 않은 작업 전체를 전달한 목록으로 교체**한다. `entry-wiring` 하나만 담아 실행했더니 아직 끝나지 않은 `ux-signoff`, `package-build`, `store-listing`, `release-signoff`, `final-review`가 로드맵에서 사라졌다(완료된 작업과 증거는 그대로였다). `entry-wiring` 완료 직후 `goal ready`가 빈 목록이고 `goal task status --task ux-signoff`가 `Unknown task`인 것을 보고 발견했고, `triage-report.md` 5장의 원래 정의에 계획 리뷰 반영(NOTES 5, 6, 7)과 후속 항목 H~J를 적용해 같은 `replan`으로 다시 등록했다. 복원 뒤 `goal status`로 열다섯 작업의 상태와 `dependsOn`, `approvalGate`, `kind`를 확인했다. 앞으로 `replan`은 완료되지 않은 작업 전체를 한 번에 담고, 실행 뒤 `goal status`로 작업 목록을 확인한다. 복원하면서 바꾼 점: `package-build`의 `writeScope`는 `tests/unit/package-contents.test.ts` 대신 `tests/package`를 쓰고, `ux-signoff`의 `writeScope`는 `src/content/present`, `src/content/print`, `src/viewer`, `src/popup`, `src/onboarding`, `src/presenter`, `src/background`, `src/shared/dom.ts`와 `docs/review/ux-signoff.md`, `examples/demo-deck.html`이다.
- L27 (package-build): Node v24.21.0에서 `node --test <디렉터리>`는 디렉터리를 모듈로 읽어 "Cannot find module"로 실패하므로 `"dir/**/*.test.ts"` 글롭을 써야 한다. 그래서 이 계획서와 설계 문서의 "`node --test tests/package`" 표기는 `npm run package:verify`(`package` 뒤 글롭 실행)로 읽는다. macOS의 `os.tmpdir()`는 `/var/...`인데 Puppeteer `extension.path`는 `/private/var/...`라서 realpath로 비교해야 한다. esbuild metafile에는 런타임 도우미가 나타나지 않으므로 `minify:false` 출력에서 `__` 이름을 찾아야 한다. `zip`은 기존 아카이브를 갱신하므로 먼저 지워야 한다. 이 셸의 `grep`은 ugrep이라 `.{0,120}` 같은 반복 패턴이 복잡도 한도로 실패하고, zsh는 따옴표 없는 `--include=*.js`를 확장하려다 실패한다.
- L28 (store-listing): macOS의 headful Chrome for Testing에서 팝업 페이지에 `setViewport`를 부르면 Puppeteer 25.18.1이 오류 처리 중 "Cannot read private member #logger"로 원래 오류를 가리고 죽는다. 팝업은 `screenshot({clip:{…, scale}})`로 캡처해야 하며, 결과에 화면 배율 2가 곱해지므로 다른 페이지에 붙일 때는 CSS px로 크기를 지정한다. Chrome 스크린샷 PNG는 불투명하면 색 유형 2(RGB), 투명이 있으면 6(RGBA)이므로 알파 없는 24비트 PNG를 위해 다시 인코딩하지 않아도 된다. Node 24에서는 `.mjs` 스크립트가 `tests/e2e/helpers/index.ts`를 바로 import할 수 있다. HUD는 2초 뒤 숨겨지므로 캡처 전후에 CDP pierce로 `data-idle`을 확인한다. 아이콘을 바꾸면 ZIP 해시가 바뀌므로 해시를 적은 증거 항목은 가장 나중 값을 기준으로 읽는다.
- L21 (replan): `goal replan --tasks`는 선행 작업이 `active`이면 "depends on unknown task"로 거절한다(완료된 작업과 같은 호출에 담긴 작업만 의존성으로 인정한다). 아직 끝나지 않은 작업에 의존하는 작업의 `writeScope`를 바꾸려면 그 선행 작업이 완료된 뒤에 `replan`한다. `entry-wiring`의 `writeScope`에 `src/content/print`와 `docs/spec/convention.md`를 더하는 `replan`은 `presenter-view` 완료 직후, `entry-wiring` 시작 전에 한다(후속 항목 A, B).
- L20 (병렬 작업): 병렬 worker 둘이 각자 `PODIUM_OUT_DIR=dist-<작업 ID>`로 빌드하고 headful E2E를 동시에 돌렸을 때 서로의 결과를 깨뜨린 흔적은 없었다(각 19/19, 14/14). `goal verify`는 직렬로 실행했다.

## Evidence

- scaffold (2026-12-02): `goal verify`로 `moduleAcceptance`(`sh -c "npm run build && node --test tests/unit/manifest-policy.test.ts tests/unit/build-output.test.ts"`, 종료 코드 0)와 `surfaceIntegration`(`sh -c "npm run build && node --test tests/e2e/load.test.ts"`, 종료 코드 0)를 오케스트레이터가 직접 실행해 기록했다. 감시 대상은 소스와 설정만이고 `dist*/`는 뺐다(L5). Tests: unit manifest-policy+build-output 11/11 pass; e2e load 1/1 pass; typecheck exit 0(`npm run typecheck && npm test`를 직접 실행). worker는 구현 전 `manifest-policy`가 ENOENT로 실패하는 것을 확인했고, 임시 출력에 `.wasm`을 넣고 원본을 바꾸자 build-output 단언 2건이 실패하는 것도 확인했다고 보고했다(오케스트레이터가 재현하지는 않았다). Effective model: `opus (claude-opus-5-5)`, effort `high`. 설치 버전: `pdfjs-dist@6.5.438`, `esbuild@0.28.2`, `typescript@7.0.2`, `puppeteer@25.18.1`, `@types/chrome@0.3.7`(모두 2026-11-18 이전 공개). TS 7.0.2는 `erasableSyntaxOnly`를 지원한다. `tsconfig`의 `include`는 `src`뿐이라 테스트와 하네스는 타입 검사 없이 실행만 된다(`@types/node`가 승인 목록에 없음). `minimum_chrome_version`은 147로 확정했다(L10).
- pdf-viewer (2026-12-02): 오케스트레이터가 `goal verify`로 `moduleAcceptance`(`sh -c "PODIUM_OUT_DIR=dist-pdf-viewer npm run build && PODIUM_OUT_DIR=dist-pdf-viewer node --test --test-name-pattern=load tests/e2e/viewer.test.ts"`, 종료 코드 0)와 `surfaceIntegration`(같은 형태에서 패턴 없이 `tests/e2e/viewer.test.ts` 전체, 종료 코드 0)를 직접 실행해 기록했다. 감시 대상은 `src/viewer`, `tests/e2e/viewer.test.ts`, `tests/fixtures/pdf`이고 `dist-pdf-viewer/`는 뺐다. Tests: e2e viewer 8/8 pass(worker 보고, 종료 코드는 오케스트레이터가 확인); typecheck exit 0(직접 실행). 직접 확인한 제약: `viewer.html`의 `<script>`는 `type="module" src="viewer.js"` 하나뿐이고 인라인 핸들러와 `javascript:`가 없다. `src/viewer`에 `fetch(`, `XMLHttpRequest`, `WebSocket`, `sendBeacon`, `EventSource` 호출과 `http(s)://` 문자열이 없다(첫 검사의 정규식 오류로 한 번 무효였던 결과를 올바른 정규식으로 다시 확인했다). 매니페스트 권한은 `{activeTab, scripting}` 그대로이고 `host_permissions`, `content_security_policy`, `web_accessible_resources`는 없다. `dist-pdf-viewer/pdfjs`에 `.wasm`, `pdf.sandbox*`, `quickjs*`가 없다. worker 보고(오케스트레이터가 재현하지 않음): 암호 PDF는 `qpdf` 없이 Node `crypto`로 R2 40비트 RC4 형식으로 만들어 `PasswordException` 경로를 확인했다. 빠른 연타 시 `RenderingCancelledException`을 오류로 처리하던 결함을 재현해 고쳤다. `PODIUM_E2E_FULLSCREEN=1`에서 `F` 키 전체화면은 첫 실행에서 실패하고 한 번 재시도해 통과했다(S4와 같은 불안정). 이번에 측정한 PDF.js 경로: 글꼴 없는 한글 cMap 로딩(`UniKS-UCS2-H.bcmap`, `Adobe-Korea1-UCS2.bcmap`) 통과, `useWasm:false`와 `.wasm` 부재의 조합에서 JPX 렌더와 색 통과, ICCBased와 CMYK 색 통과(실제 ICC 프로필의 색 정확도는 미측정), 표준 폰트는 Symbol과 ZapfDingbats만 확장 출처에서 받음, JBIG2는 인코더가 없어 not-run. 설계와 다르게 한 것: `isEvalSupported`와 `enableScripting`은 `getDocument`가 읽지 않아 효과가 없다(주석에 사유 기록). Effective model: `opus (claude-opus-5-5)`, effort `high`.
- convention-parser (2026-12-02): 오케스트레이터가 `goal verify`로 `moduleAcceptance`(`node --test tests/unit/convention-values.test.ts`, 종료 코드 0)와 `surfaceIntegration`(`sh -c "npm run typecheck && node --test tests/unit/convention-values.test.ts tests/e2e/parser.test.ts"`, 종료 코드 0)를 직접 실행해 기록했다. 감시 대상은 `docs/spec`, `src/shared/convention.ts`, `tests/unit/convention-values.test.ts`, `tests/e2e/parser.test.ts`, `tests/fixtures/decks`, `examples/demo-deck.html`이다. Tests: unit convention-values 16/16 pass, e2e parser 18/18 pass, typecheck exit 0(worker 로컬 보고, 종료 코드는 오케스트레이터가 확인). 직접 확인한 제약: `src/shared/convention.ts`에 `chrome.`, `document.`, `window.` 호출이 없고 모듈 최상위에서 DOM 전역을 읽지 않는다(주석 1줄만 `document`를 언급). 저장소 루트에 임시 파일이 남지 않았고(`.shot-tmp.mjs` 삭제 확인), 데크 fixture는 14개이며, red 테스트 이후 작업 범위 밖에서 바뀐 파일은 병렬 작업 `pdf-viewer`의 산출물과 계획 문서뿐이다. worker 보고(오케스트레이터가 재현하지 않음): 구현 전 단위 테스트는 `ERR_MODULE_NOT_FOUND`, e2e는 18/18 실패를 확인했다. 모든 fixture에서 `parseDeck` 호출 전후 `outerHTML`이 같다(I3). 200장 덱을 1초 안에 파싱한다. 안내 문서의 HTML 예시 2개는 경고 0으로 파싱된다. 데모 덱은 10장(발표 9장, `data-skip` 1장)이고 모두 1920×1080 안에 들어간다. 설계에 없던 반환 필드 `skipped: Element[]`를 worker가 더했고(슬라이드 0장과 전부 `data-skip`의 구분, 런타임의 `data-podium-skip` 표시용) 유지하기로 했다. 규약 해석 7건은 L17에 기록했다. Effective model: `opus (claude-opus-5-5)`, effort `high`.
- present-runtime (2026-12-02): 오케스트레이터가 `goal verify`로 `moduleAcceptance`(`node --test tests/unit/navigation.test.ts`, 종료 코드 0)와 `surfaceIntegration`(`sh -c "PODIUM_OUT_DIR=dist-present-runtime npm run build && PODIUM_OUT_DIR=dist-present-runtime node --test tests/e2e/present.test.ts"`, 종료 코드 0)를 직접 실행해 기록했다. 감시 대상은 `src/content/present`, `src/shared/navigation.ts`, `src/shared/messages.ts`, `tests/unit/navigation.test.ts`, `tests/e2e/present.test.ts`이고 `dist-present-runtime/`는 뺐다. Tests: unit navigation 11/11, e2e present 19/19 pass(worker 보고, 종료 코드는 오케스트레이터가 확인; restore outerHTML equal은 E2E가 단언); typecheck exit 0(직접 실행). 직접 확인한 제약: 소스에 `customElements`, `adoptedStyleSheets`, `insertCSS`, `fetch(`, `XMLHttpRequest`, `WebSocket`, `sendBeacon`, `EventSource`, `cloneNode`, `insertBefore`, `replaceWith`가 없다. `http(s)://` 문자열은 HUD의 SVG 네임스페이스 `http://www.w3.org/2000/svg` 한 곳뿐이고 요청이 아니다. 작성자 요소의 `className`과 `style` 변경은 없고(발견된 사용은 HUD 자체 요소와 Podium의 `<style>` 요소), 모듈 최상위에서 DOM과 `chrome.*`에 접근하지 않는다(함수 본문 안의 접근만). 매니페스트 권한은 `{activeTab, scripting}` 그대로다. 테스트 후 Chrome for Testing 프로세스가 남지 않았다. worker 보고(오케스트레이터가 재현하지 않음): 구현 전 단위는 `ERR_MODULE_NOT_FOUND`, E2E는 19/19 실패(`present.js` 없음)였고, 결함 3개(종료 때 `data-podium-chain` 미삭제, `stopImmediatePropagation` 제거, 조상 `transform` 중화 제거)를 하나씩 넣자 해당 테스트가 각각 실패했다. `PODIUM_E2E_FULLSCREEN=1`의 `F` 키 테스트는 첫 실행에 통과했다. 200장 덱 시작 왕복 1000ms 미만. 설계에 없던 `data-podium-display` 속성(`display:none` 슬라이드를 `block`으로 강제하고 토스트 1회)과 발표 중 `aside.notes` 숨김, `body` 조상 `visibility:hidden`을 더했다. 해석 11건과 한계는 worker 보고서에 있고 핵심은 "후속 작업에 넘기는 항목"에 옮겼다. Effective model: `opus (claude-opus-5-5)`, effort `high`.
- print-export (2026-12-02): 오케스트레이터가 `goal verify`로 `moduleAcceptance`(`node --test tests/unit/print-css.test.ts`, 종료 코드 0)와 `surfaceIntegration`(`sh -c "PODIUM_OUT_DIR=dist-print-export npm run build && PODIUM_OUT_DIR=dist-print-export node --test tests/e2e/print.test.ts"`, 종료 코드 0)를 직접 실행해 기록했다. 감시 대상은 `src/content/print`, `tests/unit/print-css.test.ts`, `tests/e2e/print.test.ts`이고 `dist-print-export/`는 뺐다. Tests: unit print-css 23/23, e2e print 14/14 pass(worker 보고, 종료 코드는 오케스트레이터가 확인; pages==slides, ratio ok는 E2E가 단언); typecheck exit 0와 네 단위 파일 합계 56/56 pass(직접 실행). 직접 확인한 제약: 소스에 금지 API, `http(s)://` 문자열, 작성자 `class`와 `style` 변경이 없고 모듈 최상위 DOM 접근이 없다. `src/content/print`는 `src/shared/convention.ts`만 import하고 `present` 모듈을 import하지 않는다. 작업 범위 밖에서 바뀐 파일이 없다. worker 보고(오케스트레이터가 재현하지 않음): 구현 전 단위는 `ERR_MODULE_NOT_FOUND`, E2E는 13개 중 12개 실패였다. 구현을 일부러 망가뜨려 E2E가 잡는지 확인했고(`@page`의 `!important`, 조상 중화, `loading` 원복, 노트 숨김, 이미지 대기, 5초 한도는 잡음), `break-before` 제거는 E2E가 못 잡아 단위 테스트가 지킨다. 200장 덱 `prepare` 왕복 15ms에 200쪽, 응답 없는 이미지가 있으면 `prepare`가 5,010ms에 끝난다. 설계에 없던 것: `@page`의 `!important`, 응답 경고 코드 `hidden-slide`, `cleanup`의 스크롤 복구. Effective model: `opus (claude-opus-5-5)`, effort `high`.
- presenter-view (2026-12-02): 오케스트레이터가 `goal verify`로 `moduleAcceptance`(`sh -c "PODIUM_OUT_DIR=dist-presenter-view npm run build && PODIUM_OUT_DIR=dist-presenter-view node --test --test-name-pattern=notes tests/e2e/presenter.test.ts"`, 종료 코드 0)와 `surfaceIntegration`(같은 형태에서 패턴 없이 `tests/e2e/presenter.test.ts` 전체, 종료 코드 0)를 직접 실행해 기록했다. 감시 대상은 `src/presenter`, `src/shared/messages.ts`, `src/content/present`, `src/background`, `tests/e2e/presenter.test.ts`, `tests/e2e/present.test.ts`, `tests/e2e/helpers/extension.ts`이고 `dist-presenter-view/`는 뺐다(L22로 허용한 두 파일 포함). Tests: e2e presenter 11/11, module notes 1/1 pass(worker 보고, 종료 코드는 오케스트레이터가 확인; sync both ways는 E2E가 단언). 직접 실행한 회귀: typecheck exit 0, 단위 네 파일 56/56 pass, E2E 여섯 파일(present, print, viewer, load, parser, presenter) 한 프로세스 71/71 pass, 테스트 후 Chrome for Testing 프로세스 없음. 직접 확인한 코드: `open-presenter.ts`는 `focused:true`로 창을 만들고 `sender.tab.id`가 없으면 `no-tab`으로 거절하며 상태를 들고 있지 않다. `session.ts`의 `P`는 다른 처리 키와 같이 `preventDefault`와 `stopImmediatePropagation` 뒤 `runKeyAction`으로 처리한다(L22-1). 하네스 `activate`는 모든 창의 활성 탭 중 URL이 대상 페이지와 같은 탭이 정확히 하나일 때만 통과한다(L22-2). 새 코드에 `fetch(`, `XMLHttpRequest`, `WebSocket`, `sendBeacon`, `EventSource`, `innerHTML`, `insertAdjacentHTML`, `eval(`, `http(s)://`가 없고, `presenter.html`의 `<script>`는 `type="module" src="presenter.js"` 하나뿐이며 인라인 핸들러와 `javascript:`가 없다. 매니페스트 권한은 `{activeTab, scripting}` 그대로이고 `tabs` 권한 없이 `tabs.connect`로 발표자 창이 연결된다(D4 미확인 사항 해소). worker 보고(오케스트레이터가 재현하지 않음): 구현 전 10개 중 10개 실패, 결함을 하나씩 넣어(노트를 `innerHTML`로 넣기, `startedAt` 재설정, `focused:false`, `P`의 `preventDefault` 건너뛰기) 해당 테스트가 각각 실패하는 것을 확인했다. `uninstallExtension`으로 고아 콘텐츠 스크립트를 재현해 새로고침 안내와 2초 뒤 종료, 종료 뒤 원복(I2)을 확인했다. 해석 항목: 컨텍스트 무효 시 토스트 2초 뒤 종료, 잘못된 `tab` 파라미터(`-3`, `1.5`, 빈 값)는 "탭 없음" 안내, 이동 키는 `resolvePresentKey`를 재사용하고 `next|prev|first|last`만 전달, 창 크기 960×720. Effective model: `opus (claude-opus-5-5)`, effort `high`. 이 작업은 `present-runtime`이 완료된 뒤 `src/content/present`를 바꾸고 `present.test.ts` 한 곳(`KeyP`→`KeyQ`)을 고쳤으므로 `present-runtime`의 증거 지문은 낡았다. 최종 `goal finish`의 goal 단위 receipt가 이를 대체한다.
- entry-wiring (2026-12-02): 오케스트레이터가 `goal verify`로 `moduleAcceptance`(`node --test tests/unit/manifest-policy.test.ts tests/unit/inject-failure.test.ts tests/unit/handle-command.test.ts`, 종료 코드 0)와 `surfaceIntegration`(`sh -c "PODIUM_OUT_DIR=dist-entry-wiring npm run build && PODIUM_OUT_DIR=dist-entry-wiring node --test tests/e2e/entry.test.ts"`, 종료 코드 0)를 직접 실행해 기록했다. 감시 대상은 `src/background`, `src/popup`, `src/onboarding`, `src/manifest.json`, `src/shared/messages.ts`, `src/content/print`, `docs/spec/convention.md`, `tests/unit/inject-failure.test.ts`, `tests/unit/handle-command.test.ts`, `tests/e2e/entry.test.ts`이고 `dist-entry-wiring/`는 뺐다. Tests: unit manifest-policy+inject-failure+handle-command 16/16, e2e entry 9/9 pass(worker 보고, 종료 코드는 오케스트레이터가 확인). 직접 실행한 회귀: typecheck exit 0, 단위 일곱 파일 71/71 pass, E2E 일곱 파일(present, print, viewer, load, parser, presenter, entry) 한 프로세스 80/80 pass, 테스트 후 Chrome for Testing 프로세스 없음. 직접 확인한 코드: 매니페스트는 `default_popup`과 `commands`(`start-presentation` `Alt+Shift+P`, `export-pdf` 키 없음)만 더했고 `permissions`는 `["activeTab","scripting"]`, `minimum_chrome_version`은 147 그대로이며 허용하지 않은 키(`host_permissions`, `content_scripts`, `web_accessible_resources`, `content_security_policy`, `tabs`, `storage`, `notifications` 등)가 없다. 새 코드에 `fetch(`, `XMLHttpRequest`, `WebSocket`, `sendBeacon`, `EventSource`, `innerHTML`, `insertAdjacentHTML`, `eval(`, `new Function`, `http(s)://`가 없다. `popup.html`과 `onboarding.html`의 `<script>`는 `type="module"` 외부 파일 하나씩이고 인라인 핸들러와 `javascript:`가 없다. 서비스 워커 엔트리는 등록만 한다. 작업 범위 밖에서 바뀐 파일이 없다(`src/content/present`는 그대로). worker 보고(오케스트레이터가 재현하지 않음): 구현 전 단위 두 파일은 `ERR_MODULE_NOT_FOUND`, E2E는 9/9 실패였고, 인쇄 전 발표 `stop` 호출을 일부러 빼자 내보내기 테스트가 실패했다. 실측: 팝업 → SW → `executeScript`가 `file://`와 `http://127.0.0.1`에서 동작(팝업 직접 주입으로 바꿀 필요 없음), 발표 중 내보내기는 `stop` 다음 `start` 순서로 둘 다 `{frameId:0}`, `chrome://version/`는 `denied`와 `fileAccess:true`, `commands.getAll()`에서 `start-presentation`은 `⌥⇧P` 등록. 해석 항목: 경고가 있는 성공은 팝업을 닫지 않음, 인쇄의 `presentation-active`는 `context-invalid`로 매핑(발표를 먼저 멈춘 뒤에도 남은 발표 표시는 고아 스크립트의 흔적이므로), `no-slides` 안내 뒤에 PDF 보기 안내 한 문장, `denied` 판정 문자열을 S1보다 넓힘(웹 스토어 거부 문구는 실측하지 않은 Chromium 문자열), `tabId`는 0 이상 정수만 허용, 단축키 실패 안내는 탭별 배지 `!`와 `setTitle`, 런타임 동작은 규약 문서 9.1에 추가. Effective model: `opus (claude-opus-5-5)`, effort `high`.
- package-build (2026-12-02): 오케스트레이터가 `goal verify`로 `moduleAcceptance`(`node --test tests/unit/no-remote-code.test.ts`, 종료 코드 0)와 `surfaceIntegration`(`npm run package:verify`, 종료 코드 0)를 직접 실행해 기록했다. worker가 지시한 `sh -c "npm run package && node --test tests/package"`는 Node 24가 디렉터리 인자를 모듈로 읽어 실패하므로(L27) 같은 일을 글롭으로 하는 `package:verify`로 바꾸어 기록했다. 감시 대상은 `scripts/package.mjs`, `package.json`, `THIRD_PARTY_NOTICES.md`, `tests/package`, `tests/unit/no-remote-code.test.ts`, `tests/fixtures/remote-code`이고 `dist*/`와 `release/`는 뺐다. Tests: no-remote-code 20/20, package-contents+package-load 9/9 pass(worker 보고, 종료 코드는 오케스트레이터가 확인); typecheck exit 0, `npm test` exit 0(단위 91/91, E2E 80/80, 직접 실행), 테스트 후 Chrome for Testing 프로세스와 `podium-e2e-*` 임시 폴더 없음. 직접 확인한 산출물: `release/podium-1.0.0.zip` 219개 파일, 압축 전 4,353,004 B, ZIP 2,266,964 B, sha256 `25ffedb4fc5f6f5dc8ba0b993378eb5be036d0666b6fa571096b14e7119ae150`(아이콘 변경으로 대체됨, 현재 기준은 `final-review` 항목)(재생성한 ZIP이 worker 보고와 같아 재현 가능). 최상위는 `manifest.json`, `THIRD_PARTY_NOTICES.md`, `background`, `content`, `icons`, `onboarding`, `popup`, `presenter`, `viewer`, `pdfjs`이고 `.wasm`, `.map`, `quickjs*`, `pdf.sandbox*`, `.ts`, `.DS_Store`, `src/`, `tests/`, `docs/`, `spikes/`, `node_modules`, `__MACOSX`가 없다. ZIP의 `manifest.json`은 `src/manifest.json`과 동일하다. `dist`의 우리 코드(`pdfjs/` 제외)에 남은 `http(s)://` 문자열은 `present.js`의 SVG 네임스페이스 `http://www.w3.org/2000/svg` 한 곳뿐이다. `THIRD_PARTY_NOTICES.md`는 `dist/pdfjs`의 `LICENSE*` 파일 11개의 원문을 모두 담고 있음을 직접 대조했다(빠진 것 0개). 변경 범위: 작업 범위 밖에서 바뀐 파일이 없고 `package.json`은 `package`와 `package:verify` 두 줄만 더했다. worker 보고(오케스트레이터가 재현하지 않음): 탐지기를 비운 상태에서 `no-remote-code`가 1개 통과·17개 실패(음성 fixture 16개 전부와 관문 테스트)했고 규칙을 넣은 뒤 20/20이다. ZIP에 `.wasm`과 `src/a.ts`를 넣고 고지 문서를 지우면 `package-contents` 4건이 실패하고, `dist/popup/popup.js`에 `fetch("https://example.com/x")`를 붙이면 `remote-url`로 잡혔다(모두 원복 확인). esbuild가 산출물에 코드를 넣지 않음은 metafile, `minify:false` 도우미 이름 검색 0건, `@license`·`Copyright` 0건으로 확인했다고 보고했다. 해석 항목: 포괄 `remote-url` 규칙(esbuild가 문자열을 변수로 끌어올림), 허용 목록은 따옴표로 감싼 SVG 네임스페이스와 정확히 같은 경우만이며 요청 규칙에서는 허용하지 않음, 매니페스트는 허용 키 목록으로 단언, ZIP 항목 시각을 2000-01-01 UTC로 고정해 재현성 확보. Effective model: `opus (claude-opus-5-5)`, effort `high`.
- ux-signoff (2026-12-02): 사용자가 대화에서 "승인하고 다음 단계로"를 직접 선택해 승인했고, 그 뒤에 `goal task --task ux-signoff --status active --approve-gate`로 게이트를 풀었다(승인 전에는 풀지 않았다). 승인 근거와 사용자가 확인한 범위, 확인하지 않은 범위, 미룬 항목은 `docs/review/ux-signoff.md`에 있다. 사용자가 확인한 것은 데모 덱의 발표, PDF 내보내기, 내보낸 PDF의 뷰어 열기, 단축키이고 고칠 점은 없었다. 확인하지 않은 것(실제 Claude Code 덱 3개, 외부 도구 PDF 3개, 토글 OFF 안내)은 스토어 제출 전 사용자 확인으로 남는다. 오케스트레이터가 `goal verify`로 `moduleAcceptance`(`sh -c "npm run build && node --test --test-name-pattern=demo tests/e2e/parser.test.ts"`, 종료 코드 0)와 `surfaceIntegration`(`npm test`, 종료 코드 0)을 직접 실행해 기록했다. 감시 대상은 `docs/review/ux-signoff.md`, `examples/demo-deck.html`, `src`이다. Tests: 이번 실행에서는 통과 개수를 따로 캡처하지 않았다. 소스는 직전에 직접 실행한 `npm test`(단위 91/91, E2E 80/80)와 같고 이후 바뀐 것은 `docs/` 문서뿐이다. 코드 변경은 없었다(피드백 없음). 이 작업은 worker 없이 오케스트레이터가 승인 기록만 작성했다. Effective model: n/a(승인 기록, worker 미사용).
- store-listing (2026-12-02): 오케스트레이터가 `goal verify`로 `moduleAcceptance`(`node --test tests/unit/store-assets.test.ts`, 종료 코드 0)와 `surfaceIntegration`(`sh -c "npm run build && node scripts/screenshots.mjs && node --test tests/unit/store-assets.test.ts"`, 종료 코드 0)를 직접 실행해 기록했다. 감시 대상은 `docs/store`, `scripts/screenshots.mjs`, `store/icon.svg`, `store/make-icons.mjs`, `store/icon-notes.md`, `README.md`, `src/icons`, `src/manifest.json`, `tests/unit/store-assets.test.ts`이고 `store/screenshots/`와 `dist*/`는 뺐다(표면 명령이 다시 쓰므로, L5). Tests: store-assets 11/11 pass(worker 보고, 종료 코드는 오케스트레이터가 확인); 직접 실행한 회귀: typecheck exit 0, `npm test` exit 0(단위 102/102 = 기존 91 + 새 11, E2E 80/80), `npm run package` exit 0, `npm run package:verify` 9/9 pass, 테스트 후 Chrome for Testing 프로세스와 `podium-e2e-*` 임시 폴더 없음. 직접 확인한 산출물: 스크린샷 다섯 장은 `file` 출력으로 모두 1280×800 8비트 RGB(알파 없음)이고 그중 `01-present.png`와 `03-popup.png`를 눈으로 보았다(사용자 이름이나 경로 없음, 데모 덱 화면). 아이콘 네 장은 16, 32, 48, 128 RGBA이며 128 아이콘을 눈으로 보았다(주황 케이스 막대, 남색 슬라이드 면). `docs/store`, `README.md`, `store/icon-notes.md`, 스크립트에서 개인 이름과 회사 이름, 홈 경로, 이메일 형태 문자열을 찾았으나 0건(종료 코드 1). 금지 표현(`최고`, `공식`, `1위`)도 0건. 자리표시자는 `{{개발자 이름}}`, `{{연락처 이메일}}`, `{{처리방침 URL}}`, `{{시행일}}`, `{{라이선스}}` 다섯 개뿐이고 모두 `docs/store/open-items.md`에 위치가 적혀 있다. 작업 범위 밖에서 바뀐 파일은 오케스트레이터가 수정한 계획서, 조사 문서, 승인 기록뿐이다(`src/manifest.json` 포함 `src`는 아이콘 외 그대로). `listing.md`와 `privacy-policy.md`를 읽어 주장이 코드와 테스트 근거로 표에 연결되어 있고, 한계는 후속 항목 F, E, K, H와 `ux-signoff` 미확인 항목을 그대로 옮겼으며, 확인하지 않은 호환성 주장이 없음을 확인했다. 새 ZIP: `release/podium-1.0.0.zip` sha256 `2fa574921294fbfe6274e687da1732e68556d3613dbe53a6891018231e05158b`(worker 보고와 같아 재현 가능, 이후 아이콘을 두 번 더 바꿔 대체됨. 현재 기준은 `final-review` 항목). worker 보고(오케스트레이터가 재현하지 않음): 구현 전 테스트는 11개 중 9개 실패(스크린샷 0장, 임시 아이콘의 불투명 여백 7,168화소, 문서 없음)했고, 임시 사본 25개에 크기가 틀린 PNG, 알파가 있는 여백, 허용되지 않은 자리표시자, 이메일, 금지 표현 등을 넣어 25개 모두 의도한 단언이 실패함을 확인했다(사본은 삭제). 스크린샷을 이후 다섯 번 연속 다시 만들었을 때 다섯 파일이 바이트까지 같았으나 첫 실행에서 `03-popup.png`만 달랐고 원인은 찾지 못했다. 해석 항목: 스크린샷 테마를 밝은 색과 동작 줄이기로 고정, 발표자 창을 1280×800 뷰포트로 렌더링해 캡처, 권한 사유 절 제목 집합이 매니페스트 `permissions`와 정확히 같을 것, 데이터 공개 체크 방법과 카테고리는 정하지 않음. 범위 밖 필요 변경(하지 않음): `package.json`에 스토어 자료 스크립트 등록(선택), 아이콘 존재 확인이 네 테스트에 있는 중복(공통화는 `final-review`에서 판단). 사용자가 정할 항목은 `docs/store/open-items.md`에 모았고 `release-signoff`에서 다룬다. Effective model: `opus (claude-opus-5-5)`, effort `high`(보고된 모델 ID 확인, 실제 effort는 unreported).
- release-signoff (2026-12-02): 사용자가 대화에서 "이대로 진행하죠"라고 직접 답해 승인했고, 그 뒤에 `goal task --task release-signoff --status active --approve-gate`로 게이트를 풀었다(승인 전에는 풀지 않았다). 승인 기록과 범위(아이콘 현재 모양과 색, 스크린샷 다섯 장, 설명과 권한 사유와 처리방침 문구를 현재 상태 그대로 사용)와 해석의 한계(구체적 의견은 아이콘뿐이고 스크린샷과 문구에는 의견이 없었으며, 승인 직전 질문에 "이대로 진행하죠"로 답함)는 `docs/store/release-checklist.md`에 있다. 오케스트레이터가 `goal verify`로 `moduleAcceptance`(`node --test tests/unit/store-assets.test.ts`, 종료 코드 0)와 `surfaceIntegration`(`sh -c "npm run build && node scripts/screenshots.mjs && node --test tests/unit/store-assets.test.ts"`, 종료 코드 0)를 직접 실행해 기록했다. 감시 대상은 `docs/store`, `scripts/screenshots.mjs`, `store/icon.svg`, `store/make-icons.mjs`, `store/icon-notes.md`, `README.md`, `LICENSE`, `src/icons`, `src/manifest.json`, `tests/unit/store-assets.test.ts`이고 `store/screenshots/`와 `dist*/`는 뺐다. Tests: store-assets 11/11 pass(직접 실행). 이 작업은 worker 없이 오케스트레이터가 승인 기록만 작성했다. 확인한 사실: 표면 명령이 다시 만든 스크린샷 다섯 장이 직전 커밋본과 바이트가 달랐으나 두 번 연속 생성한 결과는 서로 같았고(결정적), 01과 03을 눈으로 비교해 화면 내용이 같았으며 03의 팝업 카드 위치만 1px 달랐다. 세션이나 환경에 따라 바이트가 달라질 수 있어 스크린샷은 "내용 동일"까지만 보장한다. 새 스크린샷을 커밋한다. Effective model: n/a(승인 기록, worker 미사용).
- final-review (2026-12-02): 독립 리뷰어(`pota:worker`, 요청 `opus`/`xhigh`, 보고된 모델 ID `claude-opus-5-5`, 읽기 전용)가 `docs/review/final-review.md`를 작성했다. 판정은 "조건부 인정", 차단 결함 0, 권장 6, 참고 8이다. 리뷰어는 `goal`을 실행하지 않았고(L16) 로컬 실행 결과를 보고했다: `npm run typecheck` 종료 코드 0, 단위 102/102, `npm run package` 두 번 같은 해시, `package-contents` 8/8. E2E와 `package:verify`는 화면을 띄워서 하지 않았다. 오케스트레이터가 반영한 것: (2) 데모 덱의 "어떤 PDF든" 문구를 "고른 PDF 파일을"로 고치고 스크린샷 1번만 다시 만들었다(나머지 네 장은 직전 커밋과 바이트 동일), (3) 결정 뒤에 낡은 스토어 문서 문장(`permissions.md`, `listing.md`, `open-items.md`, `release-checklist.md`, `README.md`, `icon-notes.md`)을 현재 결정에 맞게 고쳤다, (5) 저장 API 회귀 테스트 `tests/unit/no-storage-api.test.ts`를 더했다(탐지기 자체 검사 2개, 빌드 출력 검사 1개, 저장 API를 일부러 넣은 임시 사본에서 `popup/popup.js: local-storage`로 실패하는 것을 확인), (6, 7) 공개 문서의 개인 이름과 회사 이름 검색어, 홈 경로, 임시 폴더 식별자를 `<repo>`, `<pluginRoot>`, `<tmpdir>`로 일반화했다, (8) 처리방침의 경과 시간 문장을 "발표를 끝내거나 탭을 닫으면 사라집니다"로 고쳤다, (10) README에 뷰어에는 종료 키가 없음을 더했다. 반영하지 않은 것: (4) 이름 `Podium`의 스토어 중복과 상표 확인은 사용자 몫이라 `docs/store/release-checklist.md`와 `open-items.md`에 적었다, (9) 지연 이미지 미리 받기 문장은 처리방침과 모순이 아니라 더하지 않았다, (11) 설명의 알려진 한계에 실제 덱 미확인을 더할지는 사용자 결정으로 남겼다, (12) `store-assets` 검사 범위를 추적 파일 전체로 넓히는 것은 계약 변경이라 미뤘다, (13) 중복 구현 공통화(J 포함)는 다음 버전, (14) `.npmrc`는 내용을 열람할 수 없어 커밋하지 않았고 사용자가 확인한 뒤 정한다. 미뤄 둔 항목 판정(리뷰어): H, I, J, `⌥⇧P` 기호 병기는 모두 "스토어 제출 뒤로 미뤄도 된다"이며 1.0.1 후보다. 첫 커밋 이력에는 개인 이름과 회사 이름 검색어가 남아 있다(현재 파일에서만 지웠고, 이력 재작성은 force push가 필요해 사용자 판단으로 남겼다). 현재 기준 산출물: `release/podium-1.0.0.zip` sha256 `7ae56f9496875b023af9d553be140f57f8df429e85eebeace96c19e2cfa90d38`, 2,272,568 B, 219개 항목, `icons/icon-128.png`는 `src/icons/icon-128.png`와 같다(앞 16자리 `8232e27e7418814f`로 직접 대조). 같은 해시를 리뷰어와 오케스트레이터가 따로 만들어 재현했다. 최종 확인(`goal finish`)의 결과는 아래 `Goal final review evidence record`에 적는다. Effective model: `opus (claude-opus-5-5)`, effort `xhigh`(보고된 모델 ID 확인, 실제 effort는 unreported).
- package-build 후속 항목: (L) 라이선스는 사용자가 판단해야 한다: Liberation 글꼴이 Red Hat 사용권(GPL v2와 글꼴 예외)으로 ZIP에 들어가는 것, 대체 JS 파일과 라이선스를 이름으로 대응시킨 판단, Podium 자체 라이선스(고지 문서에 넣지 않았다)를 `release-signoff`에서 확인한다. (M) 스토어 업로드 시 경고 여부는 업로드하지 않아 알 수 없다. (N) ZIP 안 파일 날짜는 2000-01-01로 보이고 시간대가 다르면 해시가 달라질 수 있다.
- entry-wiring 후속 항목:
  - (H) 인쇄 중 `hidden-slide` 경고는 `startPrint`가 `window.print()`가 끝난 뒤에 응답하므로 인쇄 창이 뜨며 팝업이 닫히면 사용자에게 보이지 않을 수 있다(규약 문서에 사실대로 기록). 고치려면 `src/content/print/start.ts`의 응답 시점을 바꾸는 설계 결정이 필요하다. `ux-signoff` 피드백에서 중요하면 반영한다.
  - (I) 단축키 실패 배지 `!`는 단축키가 성공할 때만 지워지므로 팝업으로 성공해도 남을 수 있다. 작은 결함이며 `ux-signoff` 피드백 반영 때 함께 고칠지 정한다.
  - (J) `byId`와 `applyStrings`가 확장 페이지 네 곳(`presenter`, `viewer`, `popup`, `onboarding`)에 반복되어 Rule of Three를 넘었다. 공통화는 `ux-signoff` 피드백 반영 worker가 맡고, 그때 `src/shared/dom.ts`(예정)를 `writeScope`에 `replan`으로 더한다. 설정 열기 코드(팝업, 온보딩)와 실패 문구(팝업, 배경)는 각 두 번이라 그대로 둔다.
  - (K) 사람 확인에 더한다: 정식판 Chrome에서 토글 OFF와 ON 각각의 안내와 설정 열기, 팝업과 단축키로 연 실제 인쇄 대화상자(`window.print()`가 사용자 동작 없이 뜨는지, 팝업이 닫히는 시점, 인쇄 창을 오래 열어 둘 때 서비스 워커 종료), 실제 `Alt+Shift+P` 입력, 단축키 실패 배지와 제목, 경고가 있을 때 팝업이 열려 있는 흐름, 정식판 설치 시 온보딩 탭. 웹 스토어 페이지의 주입 거부 문구는 실측하지 않았다.
- 후속 작업에 넘기는 항목 (`present-runtime`, `print-export` 보고서에서):
  - (A) 숨김 슬라이드 처리가 두 모듈에서 다르다. 발표는 `data-podium-display` 속성과 HUD 토스트, 인쇄는 응답 경고 `hidden-slide`다. 규약 문서의 경고 코드는 파서 4개뿐이다. `entry-wiring`이 `types.ts`를 `src/shared/messages.ts`로 옮길 때 경고 표현을 하나로 맞추고, `docs/spec/convention.md`에 런타임 동작(숨김 슬라이드 강제 표시, 발표 중 `aside.notes` 숨김, `data-podium-display`)을 적는다.
  - (A2) `presenter-view`가 더한 런타임 동작도 같은 문서에 적는다: `P` 키가 발표자 창을 열고 작성자 처리기에는 전달되지 않는 것, 발표자 창은 포커스를 받고 두 번째 `P`는 기존 창을 앞으로 가져오는 것, 확장 컨텍스트가 무효가 되면 토스트 뒤 2초 뒤에 발표를 끝내는 것, HUD 힌트에 `P`가 있는 것. 사람 확인에 더한다: 첫 `P`에서 창이 실제로 맨 앞에 보이는지(특히 `F` 전체화면 중), 외부 모니터 배치, 두 번째 `P`.
  - (B) `entry-wiring`의 현재 `writeScope`(`src/background`, `src/popup`, `src/onboarding`, `src/manifest.json`, `tests/e2e/entry.test.ts`)에는 위 작업에 필요한 `src/shared/messages.ts`, `src/content/print`, `docs/spec/convention.md`가 없다. `entry-wiring`을 시작하기 전에 `goal replan`으로 더한다.
  - (C) 조상 중화 속성 목록과 `data-podium-slide|skip|chain` 상수가 발표와 인쇄 두 곳에 중복되어 있다(키 처리와 배율 계산도 `src/viewer`와 비슷하다). 세 곳 이상이 되면 공통화한다(Rule of Three). 지금은 두 번이라 두었다.
  - (D) `package-build`의 원격 코드 탐지기는 `present.js`의 SVG 네임스페이스 문자열 `http://www.w3.org/2000/svg`를 허용해야 한다(요청이 아니다). 음성 fixture로 탐지기가 진짜 원격 코드는 여전히 잡는지 확인한다.
  - (E) 사람 확인 항목에 더한다: 실제 인쇄 대화상자(쪽 수, 크기, 배경, 취소 시 원복), `window.print()`가 사용자 동작 없이 무시되어 `afterprint`가 오지 않는 경우의 복구, 인쇄 스타일이 대화상자 뒤 화면에도 보이는 점(D8 구조), 전체화면 중 `Esc`, 작성자가 주입 전에 `window` capture로 건 `keydown`은 막을 수 없는 한계, http(s) 페이지의 CSP `style-src`가 주입한 `<style>`에 미치는 영향, `pagehide` 정리는 미측정이다.
  - (F) 인쇄에서 구현하지 않은 한계: `body` 직속 텍스트 노드는 숨길 수 없어 첫 쪽을 밀 수 있고, 슬라이드 안 `position:fixed` 요소는 모든 쪽에 반복되며, `iframe loading="lazy"`와 작성자의 `@media print` 숨김은 처리하지 않고, `video`, `iframe`, `canvas`의 인쇄 결과는 측정하지 않았다. 스토어 설명과 안내 문서의 "알려진 한계"에 반영한다.
- Model substitution: heavy-design: 요청 `fable`(host option으로 전달), 설계 에이전트가 자기 시스템 프롬프트에서 보고한 모델 ID는 `claude-sonnet-5-5`. 호스트 치환으로 보이나 원인은 확인하지 못했다(`subagent_type: "Plan"`의 영향 여부는 미확인, 같은 세션의 `general-purpose` triage는 `claude-opus-5-5`로 보고). 정책에 따라 결과를 유지하고 같은 모델로 재디스패치하지 않았다. 설계 품질 위험은 독립 계획 리뷰(Opus)에 설계 전체를 의심하며 읽도록 요청해 보완한다. 사용자에게 한 번 알렸다. 계정이 fable을 쓸 수 없다면 사용자가 모델 상한(`POTA_MODEL_CEILING`)을 설정할 수 있다.
- Spike (spike-platform, 2026-12-02): `goal verify`로 `moduleAcceptance`(`node spikes/platform/run.mjs`, 종료 코드 0)와 `surfaceIntegration`(`node --test spikes/platform/report.test.mjs`, 종료 코드 0)를 직접 재실행해 기록했다. 재실행 전후 결과 문서는 실행 시각과 임시 경로만 달랐고 S1~S7 판정은 같았다. 판정: S1 pass, S2 fail(`activeTab`만으로 `file://` PDF를 읽을 수 없고 `file:///*`를 더하면 읽힘), S3 pass, S4 fail(액션 클릭 뒤 `requestFullscreen()`은 `Permissions check failed`), S5 pass(`1920px 1080px` → 1440×810pt, 3장 → 3쪽), S6 pass(기본 CSP에서도 `*_nowasm_fallback.js`로 렌더링), S7 pass(필요 자산 4,648,128B). Tests: spike report 7/7 probes recorded (pass 5, fail 2, not-run 0). Effective model: `sonnet (unreported)`, effort `medium`.
- Pause (2026-12-02): `package-build`까지 열한 개 작업을 완료하고 `ux-signoff` 승인 게이트(`gated`)에서 목표를 `goal pause`로 일시정지했다. 사용자가 "직접 써 보고 피드백 드리기"를 선택했다. 재개 조건: 사용자가 (1) `dist`를 Chrome에 압축해제 확장으로 로드해 `examples/demo-deck.html`과 실제 Claude Code 덱 3개, 외부 PDF 3개로 확인한 피드백, (2) 승인 여부를 알려 주는 것이다. 재개하면 `ux-signoff`가 피드백을 반영(후속 항목 H, I, J 포함)하고 `docs/review/ux-signoff.md`에 승인을 기록한 뒤 `store-listing`, `release-signoff`(처리방침 URL, Podium 라이선스, 라이선스 문구 L 확인), `final-review`로 이어진다.
- 사람 확인 결과 (사용자 직접 확인, 2026-12-02): 정식판 Chrome에서 `Option+Shift+P`(`Alt+Shift+P`)로 발표가 시작되고 끝나는 것이 동작한다고 확인했다(사람 확인 항목 3번 중 단축키 부분). 사용자가 처음에 키를 "옵션 커맨드 P"로 잘못 읽어 동작하지 않는다고 보고했다가 스스로 정정했다. 결함은 아니었으나 단축키 표기가 헷갈릴 수 있으므로 `ux-signoff`의 안내 문구 검토에서 `⌥⇧P` 같은 기호 표기를 병기할지 판단한다. 이 확인은 `ux-signoff` 승인이 아니다. 아직 확인하지 않은 것: 전체화면 `F` 키, 파일 URL 토글 OFF 안내, 인쇄 대화상자, 발표자 창, PDF 뷰어, 실제 덱과 외부 PDF.
- 사람 확인 결과 2 (사용자 직접 확인, 2026-12-02): 사용자가 `examples/demo-deck.html`로 발표를 써 보고, 그것을 PDF로 내보내고, 내보낸 PDF를 Podium 뷰어로 열어 확인했으며 "잘됨"이라고 알렸다. 단축키는 모두 사용된다고 확인했다. 고치고 싶은 점은 알리지 않았다. 확인하지 않은 것: 사용자의 실제 Claude Code 덱 3개, 외부 도구(Keynote, PowerPoint, Google Slides)가 내보낸 PDF 3개, 파일 URL 토글 OFF 안내. `ux-signoff` 승인 의사는 아직 말하지 않았다(승인 게이트는 사용자가 풀거나 요청하기 전에는 풀지 않는다).
- release-signoff 사용자 결정 (사용자 직접 선택, 2026-12-02): 데이터 사용 공개는 "수집하는 데이터 없음"으로 체크, 처리방침은 GitHub 저장소와 Pages에 공개, Podium 라이선스는 MIT, Liberation 글꼴은 수정 없이 배포하는 것을 받아들임(Pretendard 교체는 한글 표시에 영향이 없고 뷰어 재확인이 필요해 채택하지 않음), 게시 언어는 한국어만. 기록은 `docs/store/release-checklist.md`에 있다. 이 선택은 결정 기록이며 `release-signoff` 승인이 아니다. 아직 없는 것: `{{개발자 이름}}`, `{{연락처 이메일}}`, `{{시행일}}`, 실제 처리방침 URL(저장소가 아직 없음), 카테고리, 아이콘과 스크린샷과 문구에 대한 사용자의 확인과 승인. `release-signoff`의 `writeScope`가 `docs/store/release-checklist.md` 하나라서 MIT 반영(`README.md`의 `{{라이선스}}` 교체와 `LICENSE` 추가)은 저작권자 이름을 받은 뒤 같은 승인 흐름에서 처리한다. 승인 게이트는 사용자가 승인하기 전에는 풀지 않는다.
- release-signoff 후속 처리 (사용자 요청, 2026-12-02): 사용자가 제공자 이름(김문범)과 시행일(작성 당일)을 알려 주었고, "깃허브에 레포도 만들고 진행해줘요"라고 요청했다. 사용자는 이메일을 공개 문서에 보일 필요가 있는지 물었고, 공개 문서에는 쓰지 않고 문의 창구를 GitHub Issues로 했다(스토어 게시자 계정의 연락처 인증에만 필요, 그 이메일의 공개 여부는 읽은 문서에 없음). 한 일: 공개 저장소 `Kim-Munbeom/podium` 생성, 첫 커밋 `35e48a8`(작성자 이메일은 GitHub noreply), `master` 푸시, Pages(`master`의 `/docs`) 활성화, 처리방침을 공개용으로 정리(초안 안내와 근거 표를 `privacy-policy-evidence.md`로 분리, 값 반영), `LICENSE`(MIT, 저작권자 김문범)와 `README.md` 라이선스 절, `listing.md`의 안내 문서 언급을 저장소 주소로 교체, `docs/_config.yml` 추가. 직접 확인: `store-assets` 11/11 pass, 커밋 대상 161개 파일 가운데 이메일 형태 문자열과 홈 경로는 `docs/plan`, `docs/research`의 일부 줄(사용자 이름이 든 로컬 경로)뿐, `.npmrc`는 열람이 보안 훅으로 막혀 커밋에서 제외, 처리방침 페이지 HTTP 200과 내용 점검(내부 근거, 이메일, 경로 없음). 카테고리는 사용자가 "크롬 확장 프로그램"이라고 답했으나 카테고리 값이 아니어서 제출 화면에서 고르도록 남겼다. 사람 승인(아이콘, 스크린샷, 문구)은 이후 `release-signoff` 항목에서 받았다.
- release-signoff 아이콘 수정 (사용자 의견, 2026-12-02): 사용자가 "아이콘이 조금 더 단순화되고 예뻤으면 좋겠습니다"라고 알렸다. `store/icon.svg`를 남색 그라데이션 둥근 타일, 흰 슬라이드 카드, 주황 제목 막대, 연한 본문 줄, 받침의 다섯 요소로 다시 그렸고 `node store/make-icons.mjs`로 `src/icons/icon-{16,32,48,128}.png`를 다시 만들었다. 직접 확인: 흰, 어두운(`#202124`), 연한 회색 배경에서 실제 크기와 확대 크기 미리보기를 눈으로 보았고 16px에서도 타일과 카드가 알아볼 만했다. `store-assets` 11/11(128 아이콘의 사방 16px 투명 여백 포함), `build-output`과 `manifest-policy` 11/11 pass, `npm run build` exit 0. 아이콘이 바뀌어 ZIP 해시는 다시 달라지며 최종 값은 `final-review`의 `npm run package` 결과를 기준으로 읽는다. 사용자 승인은 이후 `release-signoff` 항목에서 받았다.
- release-signoff 아이콘 색 수정 (사용자 의견, 2026-12-02): 사용자가 "색은 파스텔 톤으로"를 요청했다. 임시 폴더에서 파스텔 시안 세 개(연보라 계열, 분홍에서 연보라, 하늘색에서 연보라와 분홍 포인트)를 흰 배경과 어두운 배경에서 비교하고 하늘색(`#93c5fd`)에서 연보라(`#c4b5fd`)로 이어지는 타일에 분홍(`#f9a8d4`) 제목 막대와 연한 하늘색(`#dbeafe`) 본문 줄을 고르는 시안을 적용했다. 직접 확인: 생성한 PNG를 흰, 어두운, 연한 회색 배경에서 실제 크기와 확대 크기로 보았고, `store-assets` 11/11 pass(128 아이콘 사방 16px 투명 여백 포함). 한계: 파스텔이라 흰 배경에서는 이전 남색 시안보다 타일 윤곽 대비가 약하다. 사용자 승인은 이후 `release-signoff` 항목에서 받았다.
- release-signoff 아이콘 채도 수정 (사용자 의견, 2026-12-02): 파스텔 시안에 대해 사용자가 "너무 투명해 보인다, 진하게 처리하라"고 알렸다. 한 단계 진한 두 시안(400단계, 500단계)을 임시 폴더에서 비교한 뒤 그 중간 값을 적용했다: 타일 `#4e93f8`에서 `#9974f8`, 제목 막대 `#f472b6`, 본문 줄 `#bfdbfe`, 받침 불투명 흰색. 직접 확인: 생성한 PNG를 흰, 어두운, 연한 회색 배경에서 실제 크기와 확대 크기로 보았고 타일 윤곽이 분명했다. `store-assets` 11/11 pass. 사용자 승인은 이후 `release-signoff` 항목에서 받았다.
- Pause (재개, 2026-12-02): 사용자가 다시 확인을 진행하는 중이라 목표를 `goal resume`으로 재개했다. `ux-signoff`는 사용자 피드백과 승인을 받기 전에는 시작하지 않았고, 이후 사용자 승인으로 완료했다(`ux-signoff` 항목).
- Dry-run or check: 스토어 제출 등 외부 상태 변경은 범위 밖이므로 해당 없음. 패키징은 `unzip -l` 내용 검사로 확인한다.
- Tool readiness: `toolcheck` 종료 코드 0, `Detected stacks: none`. 도구 실측은 `docs/research/triage-report.md` 1장.
- Tests: triage 단계는 구현이 없어 해당 없음. 계획 검증은 `pota plan check` 종료 코드 0.
- Goal final review evidence record: `goal finish`가 `sh -c "npm run typecheck && npm test && npm run package && npm run package:verify"`를 실행해 종료 코드 0으로 기록하고 목표를 완료했다(2026-12-02). 같은 변경 상태에서 직접 실행한 `npm run test:unit`은 105/105 pass(기존 102 + `no-storage-api` 3)다. E2E 80개와 `package:verify`의 개수는 `finish`가 출력을 남기지 않아 직접 세지 못했고, 종료 코드 0과 이전 전체 실행(E2E 80/80, package 9/9)의 같은 소스 상태로 갈음한다. 최종 ZIP sha256은 `7ae56f94…90d38` 그대로이고 실행 뒤 Chrome for Testing 프로세스와 `podium-e2e-*` 임시 폴더는 없었다. 작업 증거: `final-review`의 `moduleAcceptance`(`sh -c "npm run build && node --test tests/unit/no-remote-code.test.ts tests/unit/no-storage-api.test.ts tests/unit/manifest-policy.test.ts"`, 종료 코드 0)와 `surfaceIntegration`(`npm run package:verify`, 종료 코드 0). 독립 리뷰: `docs/review/final-review.md`(조건부 인정, 차단 0).
- Memory promotion: 승격함. `docs/memory/chrome-mv3-platform.md`(실측한 Chrome MV3 동작), `docs/memory/build-and-test.md`(빌드, 테스트, 패키징 함정), `docs/memory/pota-workflow.md`(Pota 명령 함정)를 만들고 `MEMORY.md`에 색인했다(`memory check` 종료 코드 0). 나머지 Learnings는 이 계획서에 남긴다.
- name-change (2026-12-03): 사용자가 스토어 검색에서 `Podium` 이름이 많음을 확인하고 B안(설명어 추가)을 정했다. 매니페스트 `name`을 `Podium: HTML 슬라이드 발표 · PDF 뷰어`로 바꾸고(`action.default_title`은 `Podium` 유지), 이름을 단언하는 `tests/e2e/load.test.ts:29`의 기대값을 같은 문자열로 고쳤다(약화가 아니라 계약 변경). `docs/store/listing.md`, `open-items.md`, `release-checklist.md`를 맞췄다. 확인(Quick Path, goal 없음): `npm run typecheck` 종료 코드 0, `npm run test:unit` 105/105, `npm test` 종료 코드 0(단위 105/105, E2E 80/80), `npm run package:verify` 종료 코드 0(9/9). 현재 기준 산출물: `release/podium-1.0.0.zip` 2,272,587 B, sha256 `a47115c6554b19c906396bba69404452b240c5989168d119f2f3fccbc58cbb93`, ZIP 안의 `manifest.json` `name`이 새 이름임을 확인했다. 위의 `7ae56f94…`는 이 변경으로 **대체됨**이다. 스크린샷은 팝업 안의 제품 이름 표기가 바뀌지 않아 다시 만들지 않았다. 실행 뒤 Chrome 프로세스와 `podium-e2e-*` 폴더는 남지 않았다.
- Rule candidates: 다음 네 가지를 후보로 남긴다. 규칙으로 올릴지는 사용자가 정한다. (1) 검사용 `grep`은 ERE만 쓰고 종료 코드를 함께 출력한다(L15, L24 재발). (2) `goal replan --tasks`에는 미완료 작업 전체를 넣고 실행 뒤 `goal status`로 확인한다(L26). (3) 아이콘이나 패키지 입력이 바뀌면 이전 ZIP 해시를 "대체됨"으로 표시하고 마지막 `npm run package` 값만 현재 값으로 적는다(L28). (4) 공개 저장소에 넣는 문서는 개인 정보 검사 범위에 포함한다(최종 리뷰 결함 6, 7, 12).
- Verification pass count: 작업별 `goal verify`는 작업당 모듈과 표면 각 한 번의 통과로 기록했다. 최종 리뷰 직전 `goal stats`는 영수증 31개(모두 도구에 묶인 증거, `moduleAcceptance` 12, `surfaceIntegration` 12), 재실행 2회였다. 작업 단위 영수증 일부는 뒤 작업이 같은 파일을 바꿔 낡았고(`stale`), 최종 `goal finish`의 goal 단위 영수증이 이를 대체한다. 최종 확인 결과는 `Goal final review evidence record`에 적는다.

## Status

- [x] Planned (초안)
- [x] Dry-run or check passed, or not applicable was recorded
- [x] Implemented
- [x] Module acceptance passed
- [x] Surface integration passed
- [x] Reviewed
- [x] Goal completed, or an explicit paused/blocked/cancelled reason was recorded
