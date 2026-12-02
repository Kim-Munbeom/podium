# E2E 하네스 실측 결과 (`scaffold`)

측정 환경: Chrome for Testing 157.0.8103.78, Puppeteer 25.18.1, Node 24.21.0. 이 표는 `scaffold` 작업의 worker가 측정해 보고한 값이며, 오케스트레이터가 이 파일로 옮겨 적었다. 모든 시도가 오류 없이 성공했다.

| 질문 | 결과 | 측정값 |
|---|---|---|
| 확장을 설치한 headful 브라우저에서 `page.pdf`가 되는가 | 됨 | 쪽 크기 1440×810pt |
| 새 headless(`headless:true`, `enableExtensions:true`)에서 확장이 로드되는가 | 됨 | 설치, 서비스 워커 등록, `activeTab` 주입, `page.pdf` 모두 성공 |
| 서비스 워커 최상위의 `console.error`가 `workerErrors`에 잡히는가 | 됨 | 연결할 때 다시 전달되어 기록됨 |
| `injectAndSend`가 동작하는가 | 됨 | 보낸 메시지를 그대로 돌려받음 |
| `bundleForPage`로 만든 번들을 페이지에 넣어 쓸 수 있는가 | 됨 | `globalThis.Podium` 사용 가능 |
| `makePdf`의 쪽 수 | 됨 | 슬라이드 3장 → 3쪽 |

## 이후 작업에 주는 시사점

- 설계 D12의 인쇄 우회(`outerHTML`을 임시 파일로 저장한 뒤 headless 보조 브라우저에서 `page.pdf` 만들기)는 필요하지 않다. 확장을 설치한 headful 브라우저와 새 headless 모두에서 `page.pdf`가 동작한다. `print-export`의 E2E는 확장이 설치된 브라우저에서 바로 `page.pdf`를 만들어 쪽 수와 크기를 검사한다.
- 쪽 수를 확인하는 PDF 테스트 문서에는 `body { margin: 0 }`을 넣는다. 기본 여백이 있으면 빈 쪽이 하나 더 생긴다.
- 이 측정은 `file://` 토글이 켜진 unpacked 확장에서만 했다. 정식판 Chrome에서의 동작은 사람 확인 항목이다.
