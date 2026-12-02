# Domain: build-and-test

Summary: Podium의 빌드, 테스트, 패키징 실행 함정(Node 24 글롭, Puppeteer, 해시, grep). 명령을 실행하기 전에 읽는다.
Paths: scripts/**, tests/**, package.json

## Scope

이 저장소에서 빌드, 단위와 E2E 테스트, ZIP 패키징을 돌릴 때 실제로 부딪힌 문제와 해결이다.

## Facts

- Node v24에서 `node --test <디렉터리>`는 디렉터리를 모듈로 읽어 실패한다. 글롭을 쓴다: `node --test "tests/unit/**/*.test.ts"`, 패키지는 `npm run package:verify`(L27).
- E2E는 화면이 있는 Chrome for Testing을 띄운다(`headless: false`). Puppeteer 25.18.1은 `launch({enableExtensions:true})` 뒤 `browser.installExtension(경로)`로 확장을 설치한다(L6). 새 기기에서는 `npx puppeteer browsers install chrome`이 필요하다(L12).
- 병렬 작업은 `PODIUM_OUT_DIR=dist-<작업>`으로 출력 폴더를 나눈다(L20).
- 팝업 페이지에 `setViewport`를 부르면 Puppeteer가 원래 오류를 가린 채 죽는다. 팝업은 `screenshot({clip:{…, scale}})`로 찍는다(L28).
- 아이콘이나 패키지 입력이 바뀌면 `release/podium-1.0.0.zip`은 자동으로 갱신되지 않는다. 해시를 기록하기 전에 `npm run package`를 다시 실행한다. ZIP 항목 시각은 로컬 시간대로 저장되어 시간대가 다르면 해시가 달라질 수 있다(후속 항목 N, `docs/review/final-review.md`).
- 이 셸의 `grep`은 ugrep이라 ERE만 쓴다. `(?!` 같은 PCRE 문법과 긴 반복 패턴(`.{0,120}`)은 실패한다. zsh는 따옴표 없는 `--include=*.js`를 확장하려다 실패한다(L15, L24, L27).
- 보안 훅은 민감 파일 이름(예: `keys.ts` 같은 이름)이 들어간 Bash 명령을 막는다. 그런 파일은 Read와 Edit 도구로 다룬다(L23).

## Policy

- Rule: 저장 API 사용 금지와 원격 코드 금지는 `tests/unit/no-storage-api.test.ts`, `tests/unit/no-remote-code.test.ts`가 빌드 출력에서 지킨다. 새 규칙은 문장이 아니라 테스트로 둔다.
- Rationale: 처리방침의 "저장하지 않음, 전송하지 않음"을 코드가 깨는 일을 사람이 아닌 테스트가 막아야 한다.

## References

- `package.json`, `scripts/build.mjs`, `scripts/package.mjs`, 계획서의 Learnings L6, L12, L15, L20, L24, L27, L28.
