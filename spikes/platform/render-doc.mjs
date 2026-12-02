// Renders docs/research/platform-spike.md from results.json content. Implications are static text
// written after reading the 2026-12-02 measurements; rerunning with different results needs a re-read.

const statusLabel = { pass: "가능(pass)", fail: "불가(fail)", "not-run": "미실행(not-run)" };

const bytes = (value) => `${value.toLocaleString("en-US")}B`;

const summarizeMeasured = (row) => {
  const m = row.measured;
  switch (row.id) {
    case "S1":
      return `isAllowedFileSchemeAccess=${m.fileAccessDefault}; 클릭 전 주입=${m.injectBeforeClick?.ok ? "성공" : "거부"}; 클릭 후 주입=${m.clickResult?.inject?.ok ? "성공" : "실패"}`;
    case "S2":
      return `activeTab만: fetch=${m.activeTabOnly?.fromViewerPage?.fetch?.ok}, XHR=${m.activeTabOnly?.fromViewerPage?.xhr?.ok}; +file:///*: fetch=${m.withFileHostPermission?.fromViewerPage?.fetch?.ok}, XHR=${m.withFileHostPermission?.fromViewerPage?.xhr?.ok}, 620B 읽음`;
    case "S3":
      return `popup.html 열림=${m.popupOpened}; 팝업 안 주입=${m.popupInjection?.ok}`;
    case "S4":
      return `액션 클릭 후 requestFullscreen=${m.actionClickFullscreen?.error ?? "ok"}; 대조군(실제 클릭)=${m.controlRealClickGesture}; 미결=${m.inconclusive}`;
    case "S5":
      return `1920x1080px → ${m["1920px 1080px"]?.numPages ?? m["1920x1080px"]?.numPages}쪽, ${m["1920x1080px"]?.firstPage.widthPt}x${m["1920x1080px"]?.firstPage.heightPt}pt; 1280x720px → ${m["1280x720px"]?.firstPage.widthPt}x${m["1280x720px"]?.firstPage.heightPt}pt; 5000x2812px → ${m["5000x2812px"]?.firstPage.widthPt}x${m["5000x2812px"]?.firstPage.heightPt}pt`;
    case "S6":
      return "5개 구성 모두 텍스트와 JPX 이미지 렌더 성공 (상세는 아래 S6 절)";
    case "S7":
      return `wasm+fallback+cmaps+fonts+iccs 총 ${bytes(m.A_wasmAndFallback.totalBytes)}; wasm만 ${bytes(m.B_wasmOnly.totalBytes)}; fallback만 ${bytes(m.C_fallbackOnly.totalBytes)}; 둘 다 없음 ${bytes(m.D_noWasmNoFallback.totalBytes)}`;
    default:
      return "";
  }
};

const escapeCell = (text) => String(text).replaceAll("|", "\\|").replaceAll("\n", " ");

const renderS6Table = (row) => {
  const m = row.measured;
  const names = ["defaultCsp", "minimalWasmCsp", "defaultCspUseWasmFalse", "minimalCspNoFallbackFiles", "defaultCspNoWasmFiles"];
  const description = {
    defaultCsp: "기본 CSP, wasm과 fallback 파일 모두 포함",
    minimalWasmCsp: "`'wasm-unsafe-eval'` 최소 CSP, 둘 다 포함",
    defaultCspUseWasmFalse: "기본 CSP, `useWasm: false`",
    minimalCspNoFallbackFiles: "최소 CSP, fallback JS 파일 제외",
    defaultCspNoWasmFiles: "기본 CSP, `.wasm` 파일 제외(fallback JS만)",
  };
  const lines = ["| 구성 | 텍스트 쪽 | JPX 이미지 쪽(색 확인) | 콘솔 경고 |", "|---|---|---|---|"];
  for (const name of names) {
    const entry = m[name];
    if (!entry) continue;
    const jpx = entry.jpxPage;
    const jpxCell = jpx?.ok ? `렌더, 좌=${jpx.imageLeft} 우=${jpx.imageRight}` : `실패 ${jpx?.error ?? ""}`;
    const warnings = (jpx?.console ?? []).map((line) => line.slice(0, 120)).join(" / ") || "없음";
    lines.push(`| ${description[name]} | ${entry.textPage.ok ? "렌더" : "실패"} | ${escapeCell(jpxCell)} | ${escapeCell(warnings)} |`);
  }
  return lines.join("\n");
};

const buildImplications = (s4) => `## 이후 설계 결정에 주는 시사점

아래 시사점은 위 측정값에서 나온 해석이다. "추정"이라고 적은 것은 측정하지 못한 부분이다.

### D5 권한

- 기본 권한 \`activeTab\` + \`scripting\`으로 \`file://\` HTML 페이지에 주입할 수 있다(S1). 액션 클릭 전에는 \`executeScript\`가 "Extension manifest must request permission to access the respective host"로 거부되고, 클릭 뒤에는 성공한다. 즉 activeTab이 실제로 권한을 준다.
- 확장 페이지가 \`file://\` PDF를 읽으려면 \`activeTab\`으로는 안 되고 \`host_permissions: ["file:///*"]\`가 필요하다(S2). 서비스 워커의 fetch도 같다. 현재 PDF 탭 열기(보조 진입점)를 제품에 넣는다면 이 권한이 따라온다. 설치 경고가 없다는 점(Chromium 소스 근거)과 심사 영향 미확인은 triage 보고서 그대로다.
- 이 측정은 unpacked 확장의 기본 file 접근이 켜진 상태(\`isAllowedFileSchemeAccess=true\`)에서 한 것이다. 토글 OFF 상태는 Puppeteer로 바꿀 수 없어 측정하지 못했다. "토글 OFF에서는 activeTab 주입이 안 된다"는 triage의 소스 근거(A7)는 그대로 추정으로 남는다.

### D6 PDF 진입점

- 파일 선택과 드롭은 \`File\`의 \`ArrayBuffer\`를 \`getDocument({data})\`로 넘기므로 \`file://\` 읽기가 필요 없다. S2 결과로 기본 진입점이라는 권장안이 더 강해졌다(권한 추가 없이 동작).
- 현재 PDF 탭에서 확장 버튼으로 여는 보조 진입점은 \`file:///*\` 호스트 권한을 추가해야만 확장 페이지가 읽을 수 있다. 권한을 늘리지 않으려면 이 진입점을 빼거나, 콘텐츠 스크립트가 아니라 사용자가 파일을 고르는 흐름으로 대체해야 한다. 이 선택은 설계 결정이다.
- DNR와 webNavigation 사용 여부는 이 스파이크에서 측정하지 않았다(triage의 "쓰지 않는다" 권장은 그대로).

### D7 PDF.js 구성

- 기본 CSP(\`script-src 'self'\`)에서도 워커가 뜨고 텍스트와 JPX 이미지 쪽이 렌더링된다(S6). JPX 디코딩은 WASM이 CSP에 막혀 \`CompileError ... violates the following Content Security Policy directive\` 경고를 남긴 뒤 \`openjpeg_nowasm_fallback.js\`로 대체되어 색까지 맞게 나왔다(좌 빨강, 우 파랑).
- \`'wasm-unsafe-eval'\`을 넣으면 같은 경고 없이 렌더링된다(WASM 경로로 동작한 것으로 보이지만 어느 경로가 쓰였는지는 경고 유무로 추정한 것이다).
- 결론 후보: WASM을 빼고 CSP 키를 생략해도 이미지 쪽까지 정상 동작한다. WASM을 넣는 이득은 속도이며 이번에는 속도를 측정하지 않았다. \`'wasm-unsafe-eval'\`의 심사 영향은 미확인이므로, 속도 이득이 측정되기 전에는 CSP를 기본값으로 두는 쪽이 권한 최소화 원칙에 맞다. 최종 선택은 D7에서 한다.
- \`useWasm: false\`를 지정하면 경고 없이 바로 fallback을 쓴다. CSP를 기본으로 둘 거라면 이 옵션을 주어 경고와 실패한 WASM 요청을 피할 수 있다.
- \`.wasm\` 파일을 아예 빼고(fallback JS만 포함) 기본 CSP로 돌렸을 때도 렌더링되었다. 다만 \`useWasm\`을 끄지 않으면 없는 파일을 먼저 요청하며 오류 로그를 남긴다.
- 한계: JPX만 WASM 경로를 시험했다. JBIG2와 ICC(qcms) 경로는 검증용 PDF를 만들지 못해 측정하지 않았다.

### D8 인쇄 CSS

- \`@page { size: 1920px 1080px }\`는 \`page.pdf({ preferCSSPageSize: true })\`에서 1440 x 810pt 쪽(96dpi 기준 20in x 11.25in)이 되며, 3장짜리 덱은 정확히 3쪽, 모든 쪽 크기가 같다(S5). triage의 추정이 실측으로 확인되었다.
- 1280px 720px은 960 x 540pt, \`20in 11.25in\`은 1440 x 810pt로 px와 인치 환산이 같다. 따라서 px 그대로 써도 인치 환산을 쓸 필요가 없다. 5000px 2812px도 3750 x 2109.12pt로 잘리지 않았다(이 범위에서는 최대 용지 크기 제한에 걸리지 않았다).
- 이것은 \`page.pdf\` 경로(headless)의 결과다. 사용자가 보는 인쇄 대화상자에서 배율, 여백을 바꾸는 경우와 \`window.print()\`는 측정하지 않았다.

### D12 E2E 전략

- Puppeteer 25.18.1과 Chrome for Testing 157에서, \`launch({ enableExtensions: [경로] })\`로는 확장이 등록되지 않았고(\`browser.extensions()\`가 빈 맵) \`launch({ enableExtensions: true })\` 뒤 \`browser.installExtension(경로)\`를 써야 했다. 이는 문서와 다른 동작이므로 E2E 헬퍼는 \`installExtension\`을 쓰는 것이 안전하다.
- \`page.triggerExtensionAction(extension)\`은 동작한다. 팝업이 없는 액션이면 \`action.onClicked\`가 호출되고 activeTab이 부여된다(S1). 팝업이 있는 액션이면 \`popup.html\` 타깃이 열리고 그 안에서도 activeTab 주입이 성공한다(S3). 따라서 activeTab 경로는 자동 E2E로 테스트할 수 있다.
- 서비스 워커는 \`browser.waitForTarget\`로 잡고 \`worker.evaluate\`로 \`chrome.*\`를 호출할 수 있다. 서비스 워커가 없는 확장(PDF.js 뷰어 fixture)은 워커 대기를 건너뛰어야 한다.
${
  s4?.measured?.inconclusive
    ? "- 전체화면(S4)은 이번 실행에서 판정할 수 없었다. 대조군(실제 마우스 클릭)도 실패했다. 사람이 확인할 항목으로 남기고, 대체안(`F` 키 제스처로 전체화면 진입)을 설계에 두는 편이 안전하다."
    : "- 전체화면(S4): 액션 클릭 뒤 주입한 `requestFullscreen()`은 `Permissions check failed`로 거부되었고, 같은 창에서 실제 마우스 클릭 제스처로 호출한 대조군은 성공했다. 따라서 액션 클릭에서 주입한 스크립트로 바로 전체화면에 들어가는 것은 이 환경에서 되지 않는다. 설계는 대체안(발표 모드 진입 뒤 `F` 키 같은 페이지 내 사용자 제스처로 전체화면 진입)을 기본으로 삼아야 한다."
}
- S4 재현성 주의: 개발 중 같은 코드를 네 번 실행했고, 액션 클릭 경로는 네 번 모두 \`Permissions check failed\`였다. 그러나 대조군은 앞의 두 번은 \`not granted\`(창 포커스 등 OS 상태가 원인으로 추정, 미확인)로 실패했고 뒤의 두 번(최종 실행 포함)에서는 성공했다. 대조군을 성공 조건으로 쓰는 E2E는 불안정할 수 있다. 또 대조군의 "제스처 없는 호출"은 Puppeteer의 \`page.evaluate\`가 기본으로 userGesture를 주므로 제스처 없음의 대조로는 부적합하다.
- 토글 OFF 경로는 이 환경에서 만들 수 없어 \`isAllowedFileSchemeAccess\` 스텁 단위 테스트와 사람 확인으로 나눠야 한다.
- 이 스파이크의 S1~S4는 headful Chrome 창을 띄운다(약 1분). CI 같은 디스플레이 없는 환경에서 돌아가는지는 측정하지 않았다.
`;

export const renderMarkdown = ({ environment, results }) => {
  const rows = results
    .map(
      (row) =>
        `| ${row.id} | ${escapeCell(row.question)} | ${statusLabel[row.status] ?? row.status} | ${escapeCell(summarizeMeasured(row))} | ${escapeCell(row.evidence)} |`,
    )
    .join("\n");
  const s6 = results.find((row) => row.id === "S6");
  return `# Podium 플랫폼 스파이크 결과

\`spikes/platform/run.mjs\`가 생성한 문서다. 원시 값은 \`spikes/platform/results.json\`(git 제외)에 있고, 이 문서의 표는 실행할 때마다 다시 쓰인다.

## 환경

- 실행 시각: ${environment.date}
- Node ${environment.node}, Puppeteer ${environment.puppeteer}, pdfjs-dist ${environment.pdfjsDist}, ${environment.chromeVersion} (Chrome for Testing), ${environment.platform}
- 실행 방식: ${environment.mode}
- 결과 표기: "가능(pass)"은 질문의 긍정 답이 측정으로 확인됨, "불가(fail)"는 부정 답이 측정되었거나 확인할 수 없었음(근거 참조), "미실행(not-run)"은 프로브를 실행하지 못함.

## 결과 표

| 번호 | 질문 | 결과 | 측정값 | 근거 |
|---|---|---|---|---|
${rows}

## S6 상세

${s6 ? renderS6Table(s6) : "S6 결과 없음"}

## 측정하지 못한 것과 한계

- 토글 OFF 상태(S1, S2): Puppeteer로 "파일 URL에 대한 액세스 허용"을 끌 수 없어 측정하지 못했다. 모든 측정은 unpacked 확장의 기본값(ON)에서 했다.
- S4 전체화면: 대조군 결과가 실행마다 달랐다(OS 창 상태 영향 추정). 위 D12 항목 참조.
- Chrome for Testing 157에서의 결과이며 Chrome 158 정식판과 같다는 것은 추정이다.
- 확장 페이지에 iframe으로 \`file:\`을 띄우는 경우, \`window.print()\` 대화상자, JBIG2와 ICC 경로는 측정하지 않았다.
- 크기(S7)는 자산을 있는 그대로 복사한 바이트 수다. ZIP 압축 후 크기와 esbuild 번들 결과는 아니다.

${buildImplications(results.find((row) => row.id === "S4"))}`;
};
