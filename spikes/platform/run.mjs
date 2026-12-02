// Platform spike runner: measures S1..S7 and writes results.json and docs/research/platform-spike.md.
// Probe failures are recorded as results (exit 0). Only "not-run" rows (environment errors) give exit 1.
import { cp, mkdir, mkdtemp, readdir, readFile, rm, stat, writeFile } from "node:fs/promises";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import puppeteer from "puppeteer";
import { renderMarkdown } from "./render-doc.mjs";

const run = promisify(execFile);
const here = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(here, "../..");
const pdfjsRoot = path.join(here, "node_modules/pdfjs-dist");
const ACTION_WAIT_MS = 4000;

const questions = {
  S1: "토글 ON 상태에서 activeTab 주입이 file:// HTML에 되는가 (unpacked 확장의 기본 file 접근 상태 포함)",
  S2: "activeTab만으로 확장 페이지가 file:// PDF를 fetch/XHR로 읽을 수 있는가 (실패하면 file:///* 추가 결과)",
  S3: "triggerExtensionAction이 activeTab과 팝업을 실제로 열어 주는가",
  S4: "액션 클릭 뒤 주입한 스크립트의 requestFullscreen()이 성공하는가",
  S5: "page.pdf({preferCSSPageSize})에서 @page size px 값이 실제 쪽 크기로 어떻게 나오는가 (3장 덱 쪽 수)",
  S6: "기본 CSP와 'wasm-unsafe-eval' 최소 CSP에서 PDF.js 워커와 WASM이 로드되어 렌더링되는가 (nowasm fallback 포함)",
  S7: "필요한 pdfjs-dist 자산만 골랐을 때 dist 크기",
};

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const describeError = (error) => String(error?.message ?? error).split("\n")[0];

// ---------- helpers ----------

const copyVariant = async (workDir, name, manifestPatch) => {
  const target = path.join(workDir, name);
  await cp(path.join(here, "ext/base"), target, { recursive: true });
  const manifestPath = path.join(target, "manifest.json");
  const manifest = { ...JSON.parse(await readFile(manifestPath, "utf8")), ...manifestPatch };
  await writeFile(manifestPath, JSON.stringify(manifest, null, 2));
  return target;
};

const launchWithExtension = async (extensionPath, { hasServiceWorker = true } = {}) => {
  // enableExtensions: [path] did not register the extension on Chrome for Testing 157 (extensions() was empty);
  // installing at runtime works.
  const browser = await puppeteer.launch({ headless: false, enableExtensions: true });
  const extensionId = await browser.installExtension(extensionPath);
  const extension = (await browser.extensions()).get(extensionId);
  let worker = null;
  if (hasServiceWorker) {
    const workerTarget = await browser.waitForTarget(
      (target) => target.type() === "service_worker" && target.url().includes(extensionId),
      { timeout: 10000 },
    );
    worker = await workerTarget.worker();
  }
  return { browser, extension, extensionId, worker };
};

const openFilePage = async (browser, url) => {
  const page = await browser.newPage();
  await page.goto(url);
  await page.bringToFront();
  return page;
};

const waitForWorkerValue = async (worker, expression, timeoutMs = ACTION_WAIT_MS) => {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    const value = await worker.evaluate(expression);
    if (value) return value;
    await sleep(100);
  }
  return null;
};

const activeTabId = (worker) =>
  worker.evaluate(async () => (await chrome.tabs.query({ active: true, currentWindow: true }))[0]?.id);

const tryInject = (worker, tabId) =>
  worker.evaluate(async (id) => {
    try {
      const [injection] = await chrome.scripting.executeScript({
        target: { tabId: id },
        func: () => document.title,
      });
      return { ok: true, title: injection.result };
    } catch (error) {
      return { ok: false, error: String(error.message ?? error) };
    }
  }, tabId);

// Minimal PDF writer with correct xref offsets. Each object body is a Buffer or string.
const buildPdf = (objectBodies) => {
  const chunks = [Buffer.from("%PDF-1.7\n")];
  const offsets = [];
  let position = chunks[0].length;
  objectBodies.forEach((body, index) => {
    const buffer = Buffer.concat([
      Buffer.from(`${index + 1} 0 obj\n`),
      Buffer.isBuffer(body) ? body : Buffer.from(body),
      Buffer.from("\nendobj\n"),
    ]);
    offsets.push(position);
    position += buffer.length;
    chunks.push(buffer);
  });
  const xrefLines = offsets.map((offset) => `${String(offset).padStart(10, "0")} 00000 n \n`).join("");
  const trailer =
    `xref\n0 ${objectBodies.length + 1}\n0000000000 65535 f \n${xrefLines}` +
    `trailer\n<< /Size ${objectBodies.length + 1} /Root 1 0 R >>\nstartxref\n${position}\n%%EOF\n`;
  chunks.push(Buffer.from(trailer));
  return Buffer.concat(chunks);
};

const buildTextPdf = () => {
  const content = "BT /F1 36 Tf 30 100 Td (Hello Podium) Tj ET\n0.8 0.1 0.1 rg 30 20 140 40 re f";
  return buildPdf([
    "<< /Type /Catalog /Pages 2 0 R >>",
    "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
    "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 300 160] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>",
    `<< /Length ${content.length} >>\nstream\n${content}\nendstream`,
    "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>",
  ]);
};

// Left half red, right half blue 64x64 JPEG 2000 image (via macOS sips) wrapped in a PDF with JPXDecode.
const buildJpxPdf = async (browser, workDir) => {
  const page = await browser.newPage();
  await page.setViewport({ width: 64, height: 64, deviceScaleFactor: 1 });
  await page.setContent(
    '<body style="margin:0"><div style="position:fixed;left:0;top:0;width:32px;height:64px;background:#f00"></div>' +
      '<div style="position:fixed;left:32px;top:0;width:32px;height:64px;background:#00f"></div></body>',
  );
  const pngPath = path.join(workDir, "split.png");
  const jp2Path = path.join(workDir, "split.jp2");
  await page.screenshot({ path: pngPath });
  await page.close();
  await run("sips", ["-s", "format", "jp2", pngPath, "--out", jp2Path]);
  const jp2 = await readFile(jp2Path);
  const content = "q 200 0 0 200 20 20 cm /Im0 Do Q";
  const pdf = buildPdf([
    "<< /Type /Catalog /Pages 2 0 R >>",
    "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
    "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 240 240] /Contents 4 0 R /Resources << /XObject << /Im0 5 0 R >> >> >>",
    `<< /Length ${content.length} >>\nstream\n${content}\nendstream`,
    Buffer.concat([
      Buffer.from(`<< /Type /XObject /Subtype /Image /Width 64 /Height 64 /Filter /JPXDecode /Length ${jp2.length} >>\nstream\n`),
      jp2,
      Buffer.from("\nendstream"),
    ]),
  ]);
  return { pdf, jp2Bytes: jp2.length };
};

const getPdfPageSizes = async (pdfBytes) => {
  const pdfjs = await import("pdfjs-dist/legacy/build/pdf.mjs");
  const loadingTask = pdfjs.getDocument({ data: new Uint8Array(pdfBytes), verbosity: 0 });
  const document_ = await loadingTask.promise;
  const sizes = [];
  for (let pageNumber = 1; pageNumber <= document_.numPages; pageNumber += 1) {
    const page = await document_.getPage(pageNumber);
    const [x0, y0, x1, y1] = page.view;
    sizes.push({ widthPt: x1 - x0, heightPt: y1 - y0 });
  }
  await loadingTask.destroy();
  return { numPages: document_.numPages, sizes };
};

// ---------- probes ----------

const probeS1S3S4 = async (workDir, fixtures) => {
  const rows = {};
  const extensionPath = await copyVariant(workDir, "click", {});
  const popupPath = await copyVariant(workDir, "popup", { action: { default_popup: "popup.html" } });

  // S1 + S4 (action without popup)
  try {
    const { browser, extension, worker } = await launchWithExtension(extensionPath);
    try {
      const page = await openFilePage(browser, fixtures.htmlUrl);
      const tabId = await activeTabId(worker);
      const fileAccess = await worker.evaluate(() => chrome.extension.isAllowedFileSchemeAccess());
      const before = await tryInject(worker, tabId);
      await page.triggerExtensionAction(extension);
      const clickResult = await waitForWorkerValue(worker, "globalThis.clickResult");
      const afterClick = await tryInject(worker, tabId);

      // S4 control: requestFullscreen without user activation, then with a real click gesture.
      const controlPage = await openFilePage(browser, fixtures.htmlUrl);
      const noGesture = await controlPage.evaluate(() =>
        document.documentElement.requestFullscreen().then(
          () => "ok",
          (error) => String(error),
        ),
      );
      await controlPage.evaluate(() => {
        window.__gesture = null;
        document.addEventListener("click", () => {
          document.documentElement.requestFullscreen().then(
            () => (window.__gesture = "ok"),
            (error) => (window.__gesture = String(error)),
          );
        });
      });
      await controlPage.click("h1");
      await sleep(500);
      const withGesture = await controlPage.evaluate(() => window.__gesture);

      rows.S1 = {
        status: clickResult?.inject?.ok ? "pass" : "fail",
        measured: { fileAccessDefault: fileAccess, injectBeforeClick: before, clickResult, injectAfterClick: afterClick },
        evidence: clickResult?.inject?.ok
          ? `unpacked 확장의 isAllowedFileSchemeAccess=${fileAccess}. 액션 클릭 전 executeScript는 ${before.ok ? "성공(예상 밖)" : `거부(${before.error})`}, 클릭 뒤 주입은 성공(marker="${clickResult.inject.marker}").`
          : `주입 실패: ${JSON.stringify(clickResult)}`,
      };
      rows.S4 = {
        status: clickResult?.fullscreen?.ok ? "pass" : "fail",
        measured: { actionClickFullscreen: clickResult?.fullscreen ?? null, controlNoGesture: noGesture, controlRealClickGesture: withGesture, inconclusive: withGesture !== "ok" },
        evidence: `액션 클릭 뒤 주입한 requestFullscreen: ${JSON.stringify(clickResult?.fullscreen)}. 대조군: page.evaluate 호출(Puppeteer가 userGesture를 줄 수 있어 제스처 없음의 대조로는 부적합)=${noGesture}, 실제 클릭 제스처=${withGesture} (headful 환경).${withGesture === "ok" ? "" : " 대조군의 실제 클릭도 실패하므로 이 환경에서는 결론을 낼 수 없다(미결, 사람이 확인 필요)."}`,
      };
    } finally {
      await browser.close();
    }
  } catch (error) {
    for (const id of ["S1", "S4"]) {
      rows[id] ??= { status: "not-run", measured: {}, evidence: `확장 실행 환경 오류: ${describeError(error)}` };
    }
  }

  // S3 (action with popup)
  try {
    const { browser, extension, extensionId } = await launchWithExtension(popupPath);
    try {
      const page = await openFilePage(browser, fixtures.htmlUrl);
      await page.triggerExtensionAction(extension);
      let popupResult = null;
      let popupOpened = false;
      try {
        const popupTarget = await browser.waitForTarget(
          (target) => target.url().includes(extensionId) && target.url().endsWith("popup.html"),
          { timeout: ACTION_WAIT_MS },
        );
        popupOpened = true;
        const popupPage = await popupTarget.asPage();
        await popupPage.waitForFunction("window.popupResult !== null", { timeout: ACTION_WAIT_MS });
        popupResult = await popupPage.evaluate(() => window.popupResult);
      } catch (error) {
        popupResult = { error: describeError(error) };
      }
      const activeTabGranted = popupResult?.ok === true;
      rows.S3 = {
        status: popupOpened && activeTabGranted ? "pass" : "fail",
        measured: { popupOpened, popupInjection: popupResult, clickVariantGrantedActiveTab: rows.S1?.status === "pass" },
        evidence: `popup.html 열림=${popupOpened}, 팝업에서 activeTab 주입=${JSON.stringify(popupResult)}. 팝업 없는 액션 클릭에서는 activeTab 주입이 ${rows.S1?.status === "pass" ? "성공" : "실패"}.`,
      };
    } finally {
      await browser.close();
    }
  } catch (error) {
    rows.S3 = { status: "not-run", measured: {}, evidence: `확장 실행 환경 오류: ${describeError(error)}` };
  }
  return rows;
};

const probeS2 = async (workDir, fixtures) => {
  const measured = {};
  const variants = [
    { name: "activeTabOnly", patch: {} },
    { name: "withFileHostPermission", patch: { host_permissions: ["file:///*"] } },
  ];
  try {
    for (const variant of variants) {
      const extensionPath = await copyVariant(workDir, `s2-${variant.name}`, variant.patch);
      const { browser, extension, extensionId, worker } = await launchWithExtension(extensionPath);
      try {
        const pdfPage = await openFilePage(browser, fixtures.pdfUrl);
        await pdfPage.triggerExtensionAction(extension);
        await sleep(500);
        const viewerPage = await browser.newPage();
        await viewerPage.goto(`chrome-extension://${extensionId}/viewer.html`);
        const fromViewer = await viewerPage.evaluate((url) => window.readFile(url), fixtures.pdfUrl);
        const fromWorker = await worker.evaluate(async (url) => {
          try {
            const response = await fetch(url);
            return { ok: true, bytes: (await response.arrayBuffer()).byteLength };
          } catch (error) {
            return { ok: false, error: String(error) };
          }
        }, fixtures.pdfUrl);
        measured[variant.name] = { fromViewerPage: fromViewer, fromServiceWorker: fromWorker };
      } finally {
        await browser.close();
      }
    }
  } catch (error) {
    return { status: "not-run", measured, evidence: `확장 실행 환경 오류: ${describeError(error)}` };
  }
  const readable = (entry) => entry.fromViewerPage.fetch.ok && entry.fromViewerPage.xhr.ok;
  const activeTabOk = readable(measured.activeTabOnly);
  const hostOk = readable(measured.withFileHostPermission);
  return {
    status: activeTabOk ? "pass" : "fail",
    measured,
    evidence:
      `activeTab만: 확장 페이지 fetch=${JSON.stringify(measured.activeTabOnly.fromViewerPage.fetch)}, XHR=${JSON.stringify(measured.activeTabOnly.fromViewerPage.xhr)}. ` +
      `host_permissions file:///* 추가: ${hostOk ? "읽기 성공" : "읽기 실패"} (fetch=${JSON.stringify(measured.withFileHostPermission.fromViewerPage.fetch)}).`,
  };
};

const probeS5 = async () => {
  const measured = {};
  let browser;
  try {
    browser = await puppeteer.launch({ headless: true });
    const slidesHtml = await readFile(path.join(here, "fixtures/slides.html"), "utf8");
    const cases = [
      { name: "1920x1080px", size: "1920px 1080px" },
      { name: "1280x720px", size: "1280px 720px" },
      { name: "20in x 11.25in", size: "20in 11.25in" },
      { name: "5000x2812px", size: "5000px 2812px" },
    ];
    for (const { name, size } of cases) {
      const page = await browser.newPage();
      await page.setContent(slidesHtml.replace("size: 1920px 1080px", `size: ${size}`));
      const pdfBytes = Buffer.from(await page.pdf({ preferCSSPageSize: true, printBackground: true }));
      await page.close();
      const info = await getPdfPageSizes(pdfBytes);
      const [first] = info.sizes;
      measured[name] = {
        numPages: info.numPages,
        firstPage: first,
        allPagesSame: info.sizes.every((s) => s.widthPt === first.widthPt && s.heightPt === first.heightPt),
      };
    }
    const main = measured["1920x1080px"];
    const expectedPt = { widthPt: 1440, heightPt: 810 };
    const matches = main.firstPage.widthPt === expectedPt.widthPt && main.firstPage.heightPt === expectedPt.heightPt;
    return {
      status: main.numPages === 3 ? "pass" : "fail",
      measured: { ...measured, expectedPt, matchesPxToPtAssumption: matches },
      evidence: `@page 1920px 1080px, 슬라이드 3장 → ${main.numPages}쪽, 쪽 크기 ${main.firstPage.widthPt}x${main.firstPage.heightPt}pt (추정 1440x810pt와 ${matches ? "일치" : "불일치"}).`,
    };
  } catch (error) {
    return { status: "not-run", measured, evidence: `Puppeteer headless 실행 오류: ${describeError(error)}` };
  } finally {
    await browser?.close();
  }
};

// ---------- S6 / S7 ----------

const copyPdfjsAssets = async (target, { wasm, fallback, cmaps, fonts }) => {
  const sourceBuild = path.join(pdfjsRoot, "build");
  const targetRoot = path.join(target, "pdfjs");
  await mkdir(path.join(targetRoot, "wasm"), { recursive: true });
  await cp(path.join(sourceBuild, "pdf.min.mjs"), path.join(targetRoot, "pdf.min.mjs"));
  await cp(path.join(sourceBuild, "pdf.worker.min.mjs"), path.join(targetRoot, "pdf.worker.min.mjs"));
  await cp(path.join(pdfjsRoot, "LICENSE"), path.join(targetRoot, "LICENSE"));
  for (const file of await readdir(path.join(pdfjsRoot, "wasm"))) {
    const isExcluded = file.includes("QUICKJS") || file.startsWith("quickjs-eval");
    const isWasm = file.endsWith(".wasm");
    const isFallback = file.endsWith("_nowasm_fallback.js");
    const isLicense = file.startsWith("LICENSE");
    if (isExcluded) continue;
    if (isWasm && !wasm) continue;
    if (isFallback && !fallback) continue;
    if (!isWasm && !isFallback && !isLicense) continue;
    await cp(path.join(pdfjsRoot, "wasm", file), path.join(targetRoot, "wasm", file));
  }
  if (cmaps) await cp(path.join(pdfjsRoot, "cmaps"), path.join(targetRoot, "cmaps"), { recursive: true });
  if (fonts) await cp(path.join(pdfjsRoot, "standard_fonts"), path.join(targetRoot, "standard_fonts"), { recursive: true });
  await cp(path.join(pdfjsRoot, "iccs"), path.join(targetRoot, "iccs"), { recursive: true });
};

const directorySize = async (directory) => {
  let total = 0;
  for (const entry of await readdir(directory, { withFileTypes: true })) {
    const entryPath = path.join(directory, entry.name);
    total += entry.isDirectory() ? await directorySize(entryPath) : (await stat(entryPath)).size;
  }
  return total;
};

const buildPdfjsVariant = async (workDir, name, csp, assets) => {
  const target = path.join(workDir, name);
  await cp(path.join(here, "ext/pdfjs-viewer"), target, { recursive: true });
  const manifestPath = path.join(target, "manifest.json");
  const manifest = JSON.parse(await readFile(manifestPath, "utf8"));
  if (csp) manifest.content_security_policy = { extension_pages: csp };
  await writeFile(manifestPath, JSON.stringify(manifest, null, 2));
  await copyPdfjsAssets(target, assets);
  return target;
};

const renderInExtension = async (extensionPath, pdfBytes, options) => {
  const { browser, extensionId } = await launchWithExtension(extensionPath, { hasServiceWorker: false });
  const consoleLines = [];
  try {
    const page = await browser.newPage();
    page.on("console", (message) => consoleLines.push(message.text()));
    browser.on("targetcreated", async (target) => {
      if (target.type() !== "worker") return;
      try {
        const worker = await target.worker();
        worker?.on?.("console", (message) => consoleLines.push(`[worker] ${message.text()}`));
      } catch {
        /* worker already gone */
      }
    });
    await page.goto(`chrome-extension://${extensionId}/viewer.html`);
    await page.waitForFunction("window.viewerReady === true", { timeout: 10000 });
    const result = await page.evaluate(
      (base64, renderOptions) => window.renderPdf(base64, renderOptions),
      pdfBytes.toString("base64"),
      options,
    );
    const cspViolations = await page.evaluate(() => window.cspViolations);
    const interesting = consoleLines.filter((line) => /wasm|csp|content security|nowasm|error|fail/i.test(line));
    return { ...result, cspViolations, console: interesting.slice(0, 6) };
  } finally {
    await browser.close();
  }
};

const probeS6 = async (workDir) => {
  const measured = {};
  const allAssets = { wasm: true, fallback: true, cmaps: false, fonts: false };
  const helper = await puppeteer.launch({ headless: true });
  let jpx = null;
  try {
    jpx = await buildJpxPdf(helper, workDir);
  } catch (error) {
    measured.jpxFixtureError = describeError(error);
  } finally {
    await helper.close();
  }
  const textPdf = buildTextPdf();
  const minimalCsp = "script-src 'self' 'wasm-unsafe-eval'; object-src 'self'";
  const cases = [
    { name: "defaultCsp", csp: null, assets: allAssets, options: {} },
    { name: "minimalWasmCsp", csp: minimalCsp, assets: allAssets, options: {} },
    { name: "defaultCspUseWasmFalse", csp: null, assets: allAssets, options: { useWasm: false } },
    { name: "minimalCspNoFallbackFiles", csp: minimalCsp, assets: { ...allAssets, fallback: false }, options: {} },
    { name: "defaultCspNoWasmFiles", csp: null, assets: { ...allAssets, wasm: false }, options: {} },
  ];
  try {
    for (const testCase of cases) {
      const extensionPath = await buildPdfjsVariant(workDir, `s6-${testCase.name}`, testCase.csp, testCase.assets);
      const textPage = await renderInExtension(extensionPath, textPdf, testCase.options);
      const jpxPage = jpx ? await renderInExtension(extensionPath, jpx.pdf, testCase.options) : null;
      measured[testCase.name] = { textPage, jpxPage };
    }
  } catch (error) {
    return { status: "not-run", measured, evidence: `확장 실행 환경 오류: ${describeError(error)}` };
  }
  const textOk = (entry) => entry.textPage.ok && entry.textPage.nonWhite > 0;
  const jpxOk = (entry) => Boolean(entry.jpxPage?.ok) && entry.jpxPage.imageLeft[0] > 150 && entry.jpxPage.imageRight[2] > 150;
  const summary = cases
    .map(({ name }) => `${name}: 텍스트=${textOk(measured[name]) ? "렌더" : "실패"}, JPX=${jpxOk(measured[name]) ? "렌더" : "실패"}`)
    .join("; ");
  const defaultAndMinimalText = textOk(measured.defaultCsp) && textOk(measured.minimalWasmCsp);
  return { status: defaultAndMinimalText ? "pass" : "fail", measured, evidence: summary };
};

const probeS7 = async (workDir) => {
  const measured = {};
  try {
    const configs = {
      A_wasmAndFallback: { wasm: true, fallback: true, cmaps: true, fonts: true },
      B_wasmOnly: { wasm: true, fallback: false, cmaps: true, fonts: true },
      C_fallbackOnly: { wasm: false, fallback: true, cmaps: true, fonts: true },
      D_noWasmNoFallback: { wasm: false, fallback: false, cmaps: true, fonts: true },
    };
    for (const [name, assets] of Object.entries(configs)) {
      const target = path.join(workDir, `s7-${name}`);
      await copyPdfjsAssets(target, assets);
      const root = path.join(target, "pdfjs");
      measured[name] = {
        totalBytes: await directorySize(root),
        coreJsBytes: (await stat(path.join(root, "pdf.min.mjs"))).size + (await stat(path.join(root, "pdf.worker.min.mjs"))).size,
        wasmDirBytes: await directorySize(path.join(root, "wasm")),
        cmapsBytes: await directorySize(path.join(root, "cmaps")),
        standardFontsBytes: await directorySize(path.join(root, "standard_fonts")),
        iccsBytes: await directorySize(path.join(root, "iccs")),
      };
    }
    const quickjsFiles = (await readdir(path.join(pdfjsRoot, "wasm"))).filter((file) => file.startsWith("quickjs-eval"));
    let excludedBytes = (await stat(path.join(pdfjsRoot, "build/pdf.sandbox.min.mjs"))).size;
    for (const file of quickjsFiles) excludedBytes += (await stat(path.join(pdfjsRoot, "wasm", file))).size;
    measured.excludedSandboxAndQuickjsBytes = excludedBytes;
    const a = measured.A_wasmAndFallback;
    return {
      status: "pass",
      measured,
      evidence: `A(wasm+fallback+cmaps+standard_fonts+iccs) ${a.totalBytes}B = 코어 JS ${a.coreJsBytes}B + wasm/ ${a.wasmDirBytes}B + cmaps ${a.cmapsBytes}B + standard_fonts ${a.standardFontsBytes}B + iccs ${a.iccsBytes}B. 제외한 sandbox+quickjs ${excludedBytes}B.`,
    };
  } catch (error) {
    return { status: "not-run", measured, evidence: `크기 측정 오류: ${describeError(error)}` };
  }
};

// ---------- main ----------

const safeProbe = async (probe) => {
  try {
    return await probe();
  } catch (error) {
    return { status: "not-run", measured: {}, evidence: `프로브 실행 오류: ${describeError(error)}` };
  }
};

const main = async () => {
  const workDir = await mkdtemp(path.join(tmpdir(), "podium-spike-"));
  const fixtures = {
    htmlUrl: pathToFileURL(path.join(workDir, "page.html")).href,
    pdfUrl: pathToFileURL(path.join(workDir, "sample.pdf")).href,
  };
  await cp(path.join(here, "fixtures/page.html"), path.join(workDir, "page.html"));
  await writeFile(path.join(workDir, "sample.pdf"), buildTextPdf());

  const versionBrowser = await puppeteer.launch({ headless: true });
  const chromeVersion = await versionBrowser.version();
  await versionBrowser.close();
  const environment = {
    node: process.version,
    puppeteer: JSON.parse(await readFile(path.join(here, "node_modules/puppeteer/package.json"), "utf8")).version,
    pdfjsDist: JSON.parse(await readFile(path.join(pdfjsRoot, "package.json"), "utf8")).version,
    chromeVersion,
    platform: `${process.platform}-${process.arch}`,
    mode: "S1-S4 headful Chrome for Testing, S5/S6 helper headless",
    date: new Date().toISOString(),
  };

  const byId = {};
  Object.assign(byId, await safeProbe(() => probeS1S3S4(workDir, fixtures)));
  byId.S2 = await safeProbe(() => probeS2(workDir, fixtures));
  byId.S5 = await safeProbe(() => probeS5());
  byId.S6 = await safeProbe(() => probeS6(workDir));
  byId.S7 = await safeProbe(() => probeS7(workDir));

  const results = Object.keys(questions).map((id) => ({
    id,
    question: questions[id],
    ...(byId[id] ?? { status: "not-run", measured: {}, evidence: "프로브 결과가 생성되지 않음" }),
  }));
  await writeFile(path.join(here, "results.json"), JSON.stringify({ environment, results }, null, 2));
  await writeFile(path.join(repoRoot, "docs/research/platform-spike.md"), renderMarkdown({ environment, results }));
  await rm(workDir, { recursive: true, force: true });

  for (const row of results) console.log(`${row.id} ${row.status}: ${row.evidence}`);
  process.exitCode = results.some((row) => row.status === "not-run") ? 1 : 0;
};

await main();
