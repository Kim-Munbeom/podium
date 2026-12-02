# Domain: chrome-mv3-platform

Summary: Podium이 실측한 Chrome MV3 동작(activeTab, file://, 주입, 발표자 창, 인쇄). 확장 동작을 바꾸기 전에 읽는다.
Paths: src/manifest.json, src/background/**, src/content/**, src/presenter/**

## Scope

Podium의 확장 프로그램 쪽에서 Chrome 플랫폼 동작에 관해 실제로 측정한 사실이다. 추측이나 문서만 읽은 내용은 넣지 않았다.

## Facts

- `activeTab`은 액션 클릭 뒤에만 주입을 허용한다. 팝업을 열어도 부여된다(실측 S1, S3). `activeTab`만으로 `file://` PDF를 확장 페이지가 읽을 수는 없다(S2). 액션 클릭 뒤의 `requestFullscreen()`은 `Permissions check failed`로 거절된다(S4). 출처: `docs/research/platform-spike.md`.
- `file://` 덱을 쓰려면 사용자가 확장 세부정보에서 "파일 URL에 대한 액세스 허용"을 켜야 한다. `http://127.0.0.1` 덱은 `activeTab`만으로 주입된다(L25).
- `tabs` 권한 없이도 `chrome.tabs.connect(tabId, {name})`로 발표자 창이 발표 탭과 연결된다. `tabs` 권한이 없으면 `activeTab`이 부여된 탭과 확장 자신의 페이지만 `tab.url`이 보인다(L23).
- `chrome.windows.getLastFocused()`는 OS의 맨 앞 앱과 무관하게 `windows.create({focused:true})`를 따라간다(L23).
- `tabs.sendMessage`는 응답하는 리스너가 있지만 응답하지 않으면 `undefined`로 끝나고, 받는 스크립트가 없으면 "Receiving end does not exist"로 거절된다. `chrome://` 페이지 주입 오류는 "Cannot access a chrome:// URL"이다(L18, L25).
- `window.print()` 응답은 인쇄 창이 닫힌 뒤에 오므로 팝업이 닫히면 경고를 볼 수 없다(후속 항목 H). Chrome은 `@page`의 `!important`를 존중한다(L18).
- `pdfjs-dist@6.5.438` 현대 빌드는 `Math.sumPrecise`(Chrome 147)를 조건 없이 호출하므로 `minimum_chrome_version`은 147이다(L10). 취소한 `RenderTask`를 await하면 `RenderingCancelledException`으로 끝난다(L14).

## Policy

- Rule: 권한을 늘리지 않는다. 새 동작이 `activeTab`과 `scripting` 밖의 권한을 요구하면 설계 D5를 먼저 고친다.
- Rationale: 단일 목적과 최소 권한이 스토어 심사와 처리방침의 근거다.

## References

- `docs/research/platform-spike.md`, `docs/research/heavy-design.md`, 계획서 `docs/plan/podium-extension.md`의 Learnings L10, L14, L18, L23, L25.
