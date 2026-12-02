import { after, before, test } from "node:test";
import assert from "node:assert/strict";
import { copyFile, readFile, writeFile } from "node:fs/promises";
import http from "node:http";
import type { AddressInfo } from "node:net";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { getDocument } from "pdfjs-dist/legacy/build/pdf.mjs";
import type { Page } from "puppeteer";
import type { PrintAction, PrintResponse } from "../../src/content/print/types.ts";
import { activate, injectAndSend, launchBrowser, makeTempDir, openPage, removeTempDir, repoRoot } from "./helpers/index.ts";
import type { ExtensionSession } from "./helpers/index.ts";

// print() opens a real dialog that halts the browser, so E2E drives prepare/cleanup and page.pdf; startPrint is unit-tested.
const TEST_TIMEOUT_MS = 180_000;
const PRINT_SCRIPT = "content/print/print.js";
const FIXTURE_DIR = path.join(repoRoot, "tests", "fixtures", "decks");
const PX_PER_PT = 4 / 3;
const SIZE_TOLERANCE_PX = 1;
const LARGE_DECK_PREPARE_LIMIT_MS = 2_000;
const SLOW_IMAGE_DELAY_MS = 1_500;
const RESOURCE_WAIT_LIMIT_MS = 5_000;
const RESOURCE_WAIT_SLACK_MS = 2_000;
const PODIUM_TRACES = "[data-podium-slide], [data-podium-skip], [data-podium-chain], [data-podium-pending], style[data-podium-print]";

let session: ExtensionSession;
let tempDir: string;

before(async () => {
  tempDir = await makeTempDir();
  await copyFile(path.join(repoRoot, "src", "icons", "icon-48.png"), path.join(tempDir, "pixel.png"));
  session = await launchBrowser();
});

after(async () => {
  await session?.browser.close();
  if (tempDir) await removeTempDir(tempDir);
});

interface DeckTab {
  page: Page;
  tabId: number;
}

const fixtureUrl = (name: string) => pathToFileURL(path.join(FIXTURE_DIR, name)).href;

const writeDeck = async (name: string, html: string) => {
  const filePath = path.join(tempDir, name);
  await writeFile(filePath, html);
  return pathToFileURL(filePath).href;
};

const deckHtml = ({ bodyAttributes = "", head = "", body }: { bodyAttributes?: string; head?: string; body: string }) =>
  `<!doctype html><html lang="ko"><head><meta charset="utf-8"><title>print fixture</title>${head}</head><body ${bodyAttributes}>${body}</body></html>`;

const withDeck = async (url: string, run: (deck: DeckTab) => Promise<void>) => {
  const page = await openPage(session.browser, url);
  try {
    const tabId = await activate(page, session.extension);
    await run({ page, tabId });
  } finally {
    await page.close();
  }
};

const sendPrint = (tabId: number, action: PrintAction) =>
  injectAndSend(session.worker, tabId, [PRINT_SCRIPT], { type: "podium/print", action }) as Promise<PrintResponse>;

const outerHtmlOf = (page: Page) => page.evaluate(() => document.documentElement.outerHTML);

const countTraces = (page: Page) => page.evaluate((selector: string) => document.querySelectorAll(selector).length, PODIUM_TRACES);

interface PdfPage {
  width: number;
  height: number;
  text: string;
}

// pdfjs reports Chrome's space glyphs as control characters, so text is compared without whitespace.
const compactText = (text: string) => text.replace(/[\s\x00-\x1f]+/g, "");

const readPdf = async (bytes: Uint8Array): Promise<PdfPage[]> => {
  const loadingTask = getDocument({ data: new Uint8Array(bytes), verbosity: 0 });
  const pdf = await loadingTask.promise;
  try {
    const pages: PdfPage[] = [];
    for (let pageNumber = 1; pageNumber <= pdf.numPages; pageNumber += 1) {
      const pdfPage = await pdf.getPage(pageNumber);
      const [left = 0, bottom = 0, right = 0, top = 0] = pdfPage.view;
      const content = await pdfPage.getTextContent();
      const text = compactText(content.items.map((item) => ("str" in item ? item.str : "")).join(""));
      pages.push({ width: (right - left) * PX_PER_PT, height: (top - bottom) * PX_PER_PT, text });
    }
    return pages;
  } finally {
    await loadingTask.destroy();
  }
};

const printPdf = async (page: Page) => readPdf(await page.pdf({ preferCSSPageSize: true, printBackground: true }));

const assertPageSizes = (pages: PdfPage[], width: number, height: number) => {
  pages.forEach((pdfPage, index) => {
    assert.ok(Math.abs(pdfPage.width - width) <= SIZE_TOLERANCE_PX, `${index + 1}쪽 너비 ${pdfPage.width}px != ${width}px`);
    assert.ok(Math.abs(pdfPage.height - height) <= SIZE_TOLERANCE_PX, `${index + 1}쪽 높이 ${pdfPage.height}px != ${height}px`);
  });
};

const assertPrepared = (response: PrintResponse, pages: number) => {
  assert.equal(response.ok, true, `prepare가 거절되었다: ${JSON.stringify(response)}`);
  assert.equal(response.pages, pages);
};

const exportAndRestore = async ({ page, tabId }: DeckTab, expectedPages: number, width: number, height: number) => {
  const before = await outerHtmlOf(page);
  const prepared = await sendPrint(tabId, "prepare");
  assertPrepared(prepared, expectedPages);
  const pdfPages = await printPdf(page);
  assert.equal(pdfPages.length, expectedPages, "I5: 쪽 수 = 발표 대상 슬라이드 수");
  assertPageSizes(pdfPages, width, height);
  const cleaned = await sendPrint(tabId, "cleanup");
  assert.equal(cleaned.ok, true);
  assert.equal(await outerHtmlOf(page), before, "I2: cleanup 뒤 outerHTML이 시작 전과 같다");
  assert.equal(await countTraces(page), 0);
  return { prepared, pdfPages };
};

const threeSlides = (prefix: string) =>
  [1, 2, 3].map((number) => `<section class="slide"><h1>${prefix}-${number}</h1></section>`).join("") +
  `<section class="slide" data-skip><h1>${prefix}-SKIPPED</h1></section>`;

test("쪽 크기는 덱 비율의 캔버스와 같다(16:9, 4:3, 1:1, 21:9)", { timeout: TEST_TIMEOUT_MS }, async () => {
  const cases = [
    { aspect: "16:9", width: 1920 },
    { aspect: "4:3", width: 1440 },
    { aspect: "1:1", width: 1080 },
    { aspect: "21:9", width: 2520 },
  ];
  for (const { aspect, width } of cases) {
    const url = await writeDeck(`aspect-${aspect.replace(":", "-")}.html`, deckHtml({ bodyAttributes: `data-aspect="${aspect}"`, body: threeSlides("ASPECT") }));
    await withDeck(url, async (deck) => {
      const { pdfPages } = await exportAndRestore(deck, 3, width, 1080);
      assert.ok(pdfPages.every((pdfPage) => !pdfPage.text.includes("ASPECT-SKIPPED")), `${aspect}: data-skip 슬라이드가 PDF에 나왔다`);
    });
  }
});

test("기존 fixture 여러 개: 쪽 수, 크기, outerHTML 원복", { timeout: TEST_TIMEOUT_MS }, async () => {
  const cases = [
    { name: "minimal.html", pages: 2, width: 1920 },
    { name: "full.html", pages: 5, width: 1440 },
    { name: "steps.html", pages: 6, width: 1920 },
    { name: "skip.html", pages: 3, width: 1920 },
    { name: "nested.html", pages: 2, width: 1920 },
    { name: "notes-html.html", pages: 3, width: 1920 },
    { name: "notes-long.html", pages: 1, width: 1920 },
    { name: "embedded-media.html", pages: 3, width: 1920 },
    { name: "invalid-values.html", pages: 2, width: 1920 },
    { name: "aspect-21-9.html", pages: 1, width: 2520 },
  ];
  for (const { name, pages, width } of cases) {
    await withDeck(fixtureUrl(name), async (deck) => {
      await exportAndRestore(deck, pages, width, 1080);
    });
  }
});

test("data-skip 슬라이드에는 data-podium-skip, 발표 대상에는 번호가 붙고 PDF에서 빠진다", { timeout: TEST_TIMEOUT_MS }, async () => {
  await withDeck(fixtureUrl("skip.html"), async ({ page, tabId }) => {
    assertPrepared(await sendPrint(tabId, "prepare"), 3);
    const marks = await page.evaluate(() =>
      Array.from(document.querySelectorAll("section.slide"), (slide) => ({
        id: slide.id,
        slide: slide.getAttribute("data-podium-slide"),
        skip: slide.hasAttribute("data-podium-skip"),
      })),
    );
    assert.deepEqual(marks, [
      { id: "k-bare", slide: null, skip: true },
      { id: "k-false", slide: "1", skip: false },
      { id: "k-upper", slide: "2", skip: false },
      { id: "k-true", slide: null, skip: true },
      { id: "k-zero", slide: null, skip: true },
      { id: "k-no", slide: null, skip: true },
      { id: "k-plain", slide: "3", skip: false },
      { id: "k-empty", slide: null, skip: true },
      { id: "k-spaced", slide: null, skip: true },
    ]);
    const pdfPages = await printPdf(page);
    assert.deepEqual(
      pdfPages.map((pdfPage) => pdfPage.text),
      ["false:포함", "FALSE:포함", "속성없음:포함"],
    );
    await sendPrint(tabId, "cleanup");
  });
});

test("단계 요소는 모두 보이고 노트는 숨겨지며 애니메이션과 전환은 꺼진다", { timeout: TEST_TIMEOUT_MS }, async () => {
  const url = await writeDeck(
    "steps-notes.html",
    deckHtml({
      head: `<style>
        @keyframes spin { from { rotate: 0deg } to { rotate: 360deg } }
        .spin { animation: spin 1s infinite; transition: opacity 1s }
        section.slide { transition: opacity 2s }
      </style>`,
      body: `
        <section class="slide" data-notes="ATTR-NOTE">
          <h1>STEPS-TITLE</h1>
          <p data-step id="step-a">STEP-ALPHA</p>
          <p data-step="3" id="step-b" class="spin">STEP-BRAVO</p>
          <aside class="notes">ASIDE-NOTE</aside>
        </section>
        <section class="slide"><div><aside class="notes">DEEP-NOTE</aside></div><p data-step>STEP-CHARLIE</p></section>`,
    }),
  );
  await withDeck(url, async ({ page, tabId }) => {
    const before = await outerHtmlOf(page);
    assertPrepared(await sendPrint(tabId, "prepare"), 2);
    const styles = await page.evaluate(() => {
      const steps = Array.from(document.querySelectorAll<HTMLElement>("[data-step]"), (element) => {
        const style = getComputedStyle(element);
        return { display: style.display, visibility: style.visibility };
      });
      const spin = getComputedStyle(document.querySelector("#step-b")!);
      const slide = getComputedStyle(document.querySelector("section.slide")!);
      return {
        pending: document.querySelectorAll("[data-podium-pending]").length,
        steps,
        spin: { animation: spin.animationName, transition: spin.transitionProperty },
        slideTransition: slide.transitionProperty,
      };
    });
    assert.equal(styles.pending, 0, "인쇄에서는 data-podium-pending을 붙이지 않는다");
    for (const step of styles.steps) assert.deepEqual(step, { display: "block", visibility: "visible" });
    assert.deepEqual(styles.spin, { animation: "none", transition: "none" });
    assert.equal(styles.slideTransition, "none");

    const pdfPages = await printPdf(page);
    assert.equal(pdfPages.length, 2);
    const text = pdfPages.map((pdfPage) => pdfPage.text).join("\n");
    for (const marker of ["STEP-ALPHA", "STEP-BRAVO", "STEP-CHARLIE"]) assert.ok(text.includes(marker), `${marker}가 PDF에 없다`);
    for (const marker of ["ATTR-NOTE", "ASIDE-NOTE", "DEEP-NOTE"]) assert.ok(!text.includes(marker), `${marker}가 PDF에 나왔다`);

    await sendPrint(tabId, "cleanup");
    assert.equal(await outerHtmlOf(page), before);
  });
});

test("prepare만 하고 cleanup하면(인쇄 취소 경로) 원상 복구된다", { timeout: TEST_TIMEOUT_MS }, async () => {
  await withDeck(fixtureUrl("full.html"), async ({ page, tabId }) => {
    const before = await outerHtmlOf(page);
    assertPrepared(await sendPrint(tabId, "prepare"), 5);
    assert.notEqual(await outerHtmlOf(page), before, "prepare가 문서에 표시를 붙여야 한다");
    const cleaned = await sendPrint(tabId, "cleanup");
    assert.deepEqual(cleaned, { ok: true, pages: 5, warnings: [] });
    assert.equal(await outerHtmlOf(page), before);
    assert.equal(await countTraces(page), 0);
  });
});

test("prepare와 cleanup은 멱등이다", { timeout: TEST_TIMEOUT_MS }, async () => {
  await withDeck(fixtureUrl("minimal.html"), async ({ page, tabId }) => {
    const before = await outerHtmlOf(page);
    const first = await sendPrint(tabId, "prepare");
    const preparedHtml = await outerHtmlOf(page);
    const second = await sendPrint(tabId, "prepare");
    assert.deepEqual(second, first);
    assert.equal(await outerHtmlOf(page), preparedHtml, "두 번째 prepare는 문서를 더 바꾸지 않는다");
    assert.equal(await page.evaluate(() => document.querySelectorAll("style[data-podium-print]").length), 1);
    assert.equal((await printPdf(page)).length, 2);

    assert.equal((await sendPrint(tabId, "cleanup")).ok, true);
    assert.deepEqual(await sendPrint(tabId, "cleanup"), { ok: true, pages: 0, warnings: [] });
    assert.equal(await outerHtmlOf(page), before);

    assertPrepared(await sendPrint(tabId, "prepare"), 2);
    assert.equal(await outerHtmlOf(page), preparedHtml, "cleanup 뒤 다시 prepare하면 같은 상태가 된다");
    await sendPrint(tabId, "cleanup");
    assert.equal(await outerHtmlOf(page), before);
  });
});

test("슬라이드 0장, 모두 data-skip, 발표 중이면 문서를 바꾸지 않고 거절한다", { timeout: TEST_TIMEOUT_MS }, async () => {
  const cases = [
    { url: fixtureUrl("empty.html"), reason: "no-slides", markActive: false },
    { url: fixtureUrl("all-skipped.html"), reason: "all-skipped", markActive: false },
    { url: fixtureUrl("minimal.html"), reason: "presentation-active", markActive: true },
  ];
  for (const { url, reason, markActive } of cases) {
    await withDeck(url, async ({ page, tabId }) => {
      if (markActive) await page.evaluate(() => document.documentElement.setAttribute("data-podium-active", ""));
      const before = await outerHtmlOf(page);
      const response = await sendPrint(tabId, "prepare");
      assert.equal(response.ok, false, reason);
      assert.equal(response.ok === false && response.reason, reason);
      assert.equal(response.pages, 0);
      assert.equal(await outerHtmlOf(page), before, `${reason}: 문서를 바꾸면 안 된다`);
    });
  }
});

test("podium/print가 아닌 메시지에는 응답하지 않고 문서를 바꾸지 않는다", { timeout: TEST_TIMEOUT_MS }, async () => {
  await withDeck(fixtureUrl("minimal.html"), async ({ page, tabId }) => {
    const before = await outerHtmlOf(page);
    const response = await injectAndSend(session.worker, tabId, [PRINT_SCRIPT], { type: "podium/present", action: "prepare" });
    assert.equal(response, undefined, "Chrome은 아무 리스너도 응답하지 않으면 undefined로 끝낸다");
    assert.equal(await outerHtmlOf(page), before);
  });
});

test("200장 덱: prepare 시간과 쪽 수", { timeout: TEST_TIMEOUT_MS }, async () => {
  await withDeck(fixtureUrl("large-200.html"), async ({ page, tabId }) => {
    const before = await outerHtmlOf(page);
    const startedAt = performance.now();
    assertPrepared(await sendPrint(tabId, "prepare"), 200);
    const elapsedMs = performance.now() - startedAt;
    console.log(`200장 prepare 왕복 ${elapsedMs.toFixed(0)}ms`);
    assert.ok(elapsedMs < LARGE_DECK_PREPARE_LIMIT_MS, `prepare ${elapsedMs.toFixed(0)}ms >= ${LARGE_DECK_PREPARE_LIMIT_MS}ms`);
    const pdfPages = await printPdf(page);
    assert.equal(pdfPages.length, 200);
    assertPageSizes(pdfPages, 1920, 1080);
    await sendPrint(tabId, "cleanup");
    assert.equal(await outerHtmlOf(page), before);
  });
});

test("transform 조상 안의 슬라이드와 작성자 레이아웃이 있어도 한 쪽에 캔버스 크기로 나오고 스크롤이 복구된다", { timeout: TEST_TIMEOUT_MS }, async () => {
  const url = await writeDeck(
    "transformed.html",
    deckHtml({
      bodyAttributes: 'data-aspect="4:3"',
      head: `<style>
        body { margin: 30px; padding: 20px; border: 5px solid red; display: grid }
        main { transform: scale(0.5) rotate(2deg); filter: blur(1px); display: flex; gap: 40px; padding: 50px; position: absolute; left: 100px }
        section.slide { box-sizing: content-box; width: 1000px; height: 700px; margin: 0 auto 24px; padding: 80px; transform: rotate(3deg); position: absolute; left: 33px; background: #fff }
        .fixed-banner { position: fixed; top: 0; left: 0 }
      </style>`,
      body: `
        <header class="fixed-banner">OUTSIDE-HEADER</header>
        <p>OUTSIDE-PARAGRAPH</p>
        <main>
          <section class="slide"><h1>TRANSFORM-1</h1></section>
          <div class="wrapper"><section class="slide"><h1>TRANSFORM-2</h1></section></div>
          <section class="slide"><h1>TRANSFORM-3</h1></section>
        </main>
        <div style="height: 4000px">OUTSIDE-SPACER</div>`,
    }),
  );
  await withDeck(url, async ({ page, tabId }) => {
    await page.evaluate(() => window.scrollTo(0, 700));
    const scrollBefore = await page.evaluate(() => window.scrollY);
    assert.ok(scrollBefore > 0, "스크롤 복구를 확인하려면 처음 스크롤이 0이 아니어야 한다");
    const before = await outerHtmlOf(page);
    assertPrepared(await sendPrint(tabId, "prepare"), 3);
    const rects = await page.evaluate(() =>
      Array.from(document.querySelectorAll("section.slide"), (slide) => {
        const rect = slide.getBoundingClientRect();
        return { left: Math.round(rect.left + window.scrollX), top: Math.round(rect.top + window.scrollY), width: rect.width, height: rect.height };
      }),
    );
    assert.deepEqual(rects, [
      { left: 0, top: 0, width: 1440, height: 1080 },
      { left: 0, top: 1080, width: 1440, height: 1080 },
      { left: 0, top: 2160, width: 1440, height: 1080 },
    ]);
    const pdfPages = await printPdf(page);
    assert.equal(pdfPages.length, 3);
    assertPageSizes(pdfPages, 1440, 1080);
    pdfPages.forEach((pdfPage, index) => {
      assert.ok(pdfPage.text.includes(`TRANSFORM-${index + 1}`), `${index + 1}쪽 내용: ${pdfPage.text}`);
      assert.ok(!pdfPage.text.includes("OUTSIDE"), `${index + 1}쪽에 슬라이드 밖 요소가 나왔다: ${pdfPage.text}`);
    });
    await sendPrint(tabId, "cleanup");
    assert.equal(await outerHtmlOf(page), before);
    assert.equal(await page.evaluate(() => window.scrollY), scrollBefore, "I2: 스크롤 위치 복구");
  });
});

test("작성자의 @page와 break-after 규칙이 있어도 쪽 수와 크기가 유지된다", { timeout: TEST_TIMEOUT_MS }, async () => {
  const url = await writeDeck(
    "author-page-rules.html",
    deckHtml({
      bodyAttributes: 'data-aspect="16:9"',
      body: `
        <style>
          @page { size: A4 portrait; margin: 2cm }
          section.slide { break-after: page; page-break-after: always }
          body::before { content: "BODY-BEFORE"; display: block; height: 300px }
        </style>
        <section class="slide"><h1>RULES-1</h1></section>
        <section class="slide"><h1>RULES-2</h1></section>`,
    }),
  );
  await withDeck(url, async (deck) => {
    const { pdfPages } = await exportAndRestore(deck, 2, 1920, 1080);
    assert.ok(!pdfPages.some((pdfPage) => pdfPage.text.includes("BODY-BEFORE")), "조상의 ::before가 PDF에 나왔다");
  });
});

test("작성자가 display:none으로 숨긴 슬라이드는 block으로 보이고 경고를 남긴다", { timeout: TEST_TIMEOUT_MS }, async () => {
  const url = await writeDeck(
    "hidden-slides.html",
    deckHtml({
      head: "<style>section.slide { display: none } section.slide.shown { display: flex }</style>",
      body: `
        <section class="slide shown"><h1>HIDDEN-1</h1></section>
        <section class="slide"><h1>HIDDEN-2</h1></section>
        <section class="slide" hidden><h1>HIDDEN-3</h1></section>`,
    }),
  );
  await withDeck(url, async (deck) => {
    const { prepared, pdfPages } = await exportAndRestore(deck, 3, 1920, 1080);
    assert.deepEqual(
      prepared.warnings.map((warning) => warning.code),
      ["hidden-slide", "hidden-slide"],
    );
    pdfPages.forEach((pdfPage, index) => assert.ok(pdfPage.text.includes(`HIDDEN-${index + 1}`), `${index + 1}쪽 내용: ${pdfPage.text}`));
  });
});

test("지연 로딩 이미지는 eager로 바꿔 로드한 뒤 cleanup에서 원래 값으로 되돌린다", { timeout: TEST_TIMEOUT_MS }, async () => {
  const spacerSlides = Array.from({ length: 8 }, (_, index) => `<section class="slide"><h1>SPACER-${index + 1}</h1></section>`).join("");
  const url = await writeDeck(
    "lazy-images.html",
    deckHtml({
      head: "<style>body { margin: 0 } section.slide { box-sizing: border-box; width: 1920px; height: 1080px; overflow: hidden }</style>",
      body: `
        <section class="slide"><img id="plain" src="pixel.png" alt=""></section>
        ${spacerSlides}
        <section class="slide">
          <img id="far-lazy" loading="lazy" src="pixel.png?far" alt="">
          <img id="far-upper" loading="LAZY" src="pixel.png?upper" alt="">
          <img id="far-eager" loading="eager" src="pixel.png?eager" alt="">
        </section>
        <section class="slide" data-skip><img id="skipped-lazy" loading="lazy" src="pixel.png?skipped" alt=""></section>`,
    }),
  );
  await withDeck(url, async ({ page, tabId }) => {
    const imageState = () =>
      page.evaluate(() =>
        Object.fromEntries(
          Array.from(document.querySelectorAll("img"), (image) => [image.id, { loading: image.getAttribute("loading"), loaded: image.naturalWidth > 0 }]),
        ),
      );
    const before = await outerHtmlOf(page);
    const initial = await imageState();
    assert.equal(initial["far-lazy"]?.loaded, false, "전제: 먼 지연 로딩 이미지는 아직 로드되지 않았다");

    assertPrepared(await sendPrint(tabId, "prepare"), 10);
    const prepared = await imageState();
    assert.deepEqual(prepared["far-lazy"], { loading: "eager", loaded: true });
    assert.deepEqual(prepared["far-upper"], { loading: "eager", loaded: true });
    assert.equal(prepared["far-eager"]?.loading, "eager");
    assert.equal(prepared["plain"]?.loading, null, "loading 속성이 없던 이미지에는 속성을 붙이지 않는다");
    assert.equal(prepared["skipped-lazy"]?.loading, "lazy", "인쇄 대상이 아닌 이미지는 건드리지 않는다");

    const cleaned = await sendPrint(tabId, "cleanup");
    assert.equal(cleaned.ok, true);
    const restored = await imageState();
    assert.equal(restored["far-lazy"]?.loading, "lazy");
    assert.equal(restored["far-upper"]?.loading, "LAZY", "원래 값을 대소문자까지 그대로 되돌린다");
    assert.equal(restored["far-eager"]?.loading, "eager");
    assert.equal(restored["plain"]?.loading, null, "원래 없던 loading 속성은 남지 않는다");
    assert.equal(restored["skipped-lazy"]?.loading, "lazy");
    assert.equal(await outerHtmlOf(page), before);
  });
});

// A local server makes image latency controllable: /slow answers late, /hang never answers.
const startImageServer = async () => {
  const png = await readFile(path.join(tempDir, "pixel.png"));
  const server = http.createServer((request, response) => {
    if (!request.url?.startsWith("/slow")) return;
    setTimeout(() => {
      response.writeHead(200, { "content-type": "image/png" });
      response.end(png);
    }, SLOW_IMAGE_DELAY_MS);
  });
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  const { port } = server.address() as AddressInfo;
  const close = () => {
    server.closeAllConnections();
    return new Promise<void>((resolve) => server.close(() => resolve()));
  };
  return { origin: `http://127.0.0.1:${port}`, close };
};

const farLazyImageDeck = (source: string) => {
  const spacerSlides = Array.from({ length: 8 }, (_, index) => `<section class="slide"><h1>WAIT-${index + 1}</h1></section>`).join("");
  return deckHtml({
    head: "<style>body { margin: 0 } section.slide { box-sizing: border-box; width: 1920px; height: 1080px; overflow: hidden }</style>",
    body: `${spacerSlides}<section class="slide"><img id="remote" loading="lazy" src="${source}" alt=""></section>`,
  });
};

test("prepare는 지연 로딩 이미지의 디코딩을 기다리되 5초에서 멈춘다", { timeout: TEST_TIMEOUT_MS }, async () => {
  const imageServer = await startImageServer();
  try {
    const slowUrl = await writeDeck("slow-image.html", farLazyImageDeck(`${imageServer.origin}/slow.png`));
    await withDeck(slowUrl, async ({ page, tabId }) => {
      const startedAt = performance.now();
      assertPrepared(await sendPrint(tabId, "prepare"), 9);
      const elapsedMs = performance.now() - startedAt;
      const loaded = await page.$eval("#remote", (image) => (image as HTMLImageElement).naturalWidth > 0);
      assert.equal(loaded, true, `prepare 응답 시점에 느린 이미지가 아직 로드되지 않았다(${elapsedMs.toFixed(0)}ms)`);
      await sendPrint(tabId, "cleanup");
    });

    const hangUrl = await writeDeck("hanging-image.html", farLazyImageDeck(`${imageServer.origin}/hang.png`));
    await withDeck(hangUrl, async ({ page, tabId }) => {
      const before = await outerHtmlOf(page);
      const startedAt = performance.now();
      assertPrepared(await sendPrint(tabId, "prepare"), 9);
      const elapsedMs = performance.now() - startedAt;
      console.log(`응답 없는 이미지의 prepare 왕복 ${elapsedMs.toFixed(0)}ms`);
      assert.ok(elapsedMs >= RESOURCE_WAIT_LIMIT_MS, `한도 전에 응답했다: ${elapsedMs.toFixed(0)}ms`);
      assert.ok(elapsedMs < RESOURCE_WAIT_LIMIT_MS + RESOURCE_WAIT_SLACK_MS, `한도를 넘겨 기다렸다: ${elapsedMs.toFixed(0)}ms`);
      await sendPrint(tabId, "cleanup");
      assert.equal(await outerHtmlOf(page), before);
    });
  } finally {
    await imageServer.close();
  }
});
