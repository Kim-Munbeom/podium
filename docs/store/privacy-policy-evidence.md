# 처리방침 작성 근거

`privacy-policy.md`의 주장을 어떤 코드와 테스트로 확인했는지 적은 표다. 처리방침 페이지에는 싣지 않는다.


| 방침의 주장 | 확인한 근거 |
|---|---|
| 외부로 보내지 않음, 원격 코드 없음 | `tests/unit/no-remote-code.test.ts`, E2E의 네트워크 기록(확장 출처, `file:`, `data:`, `blob:` 밖 요청 없음), `src/`에 `fetch`, `XMLHttpRequest`, `WebSocket`, `sendBeacon`, `EventSource` 호출이 없음(이 작업에서 `grep`으로 다시 확인) |
| 저장하지 않음 | 매니페스트 `permissions`가 `["activeTab","scripting"]`뿐(`tests/unit/manifest-policy.test.ts`). `src/`와 빌드 출력 `dist/`(PDF.js 포함)에 `chrome.storage`, `localStorage`, `sessionStorage`, `indexedDB`, `document.cookie`가 없음(이 작업에서 `grep`으로 확인) |
| 실행한 순간의 현재 탭만 | `activeTab`만 쓰고 호스트 권한이 없음. 액션 클릭 전 주입은 거부되고 클릭 뒤에는 성공(실측 S1, `docs/research/platform-spike.md`) |
| 슬라이드, 제목, 노트를 읽음 | `src/shared/convention.ts`의 `parseDeck`, 발표자 창 메시지(`src/shared/messages.ts`의 `init`에 제목과 노트) |
| PDF는 메모리에서만 | `src/viewer/viewer.entry.ts`가 `File`을 `arrayBuffer()`로 읽어 `getDocument`에 넘김(설계 D6) |
| 인쇄 파일은 Chrome이 저장 | `src/content/print/print.entry.ts`가 `startPrint`(`start.ts`)에 `window.print()`를 넘겨 Chrome 인쇄 창만 열고, `downloads` 권한이 없음 |
| 페이지 원복 | 발표와 인쇄 E2E가 종료 뒤 `outerHTML`이 시작 전과 같음을 단언(I2) |
| 경과 시간은 메모리 | `src/presenter/presenter.entry.ts`가 `setInterval`로 화면만 갱신하고 저장 API를 쓰지 않음 |
