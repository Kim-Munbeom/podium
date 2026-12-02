import { after, before, test } from "node:test";
import assert from "node:assert/strict";
import { writeFile } from "node:fs/promises";
import path from "node:path";
import type { KeyInput, Page } from "puppeteer";
import { STRINGS } from "../../src/viewer/strings.ts";
import { launchBrowser, makePdf, makeTempDir, removeTempDir, repoRoot } from "./helpers/index.ts";
import type { ExtensionSession } from "./helpers/index.ts";

const TEST_TIMEOUT_MS = 180_000;
const RENDER_TIMEOUT_MS = 20_000;
const LONG_DOCUMENT_PAGES = 300;
const LONG_DOCUMENT_MOVE_LIMIT_MS = 5_000;
const FIXTURE_DIR = path.join(repoRoot, "tests", "fixtures", "pdf");
const CHECK_FULLSCREEN = process.env.PODIUM_E2E_FULLSCREEN === "1";

let session: ExtensionSession;
let tempDir: string;

before(async () => {
  tempDir = await makeTempDir();
  session = await launchBrowser();
});

after(async () => {
  await session?.browser.close();
  if (tempDir) await removeTempDir(tempDir);
});

interface ViewerPage {
  page: Page;
  requests: string[];
  pageErrors: string[];
}

// The extension origin is the only place the viewer may reach (I1); blob: and data: stay in memory.
const isAllowedRequest = (url: string) =>
  url.startsWith(`chrome-extension://${session.extensionId}/`) || url.startsWith("blob:") || url.startsWith("data:");

const openViewer = async (): Promise<ViewerPage> => {
  const requests: string[] = [];
  const pageErrors: string[] = [];
  const page = await session.browser.newPage();
  page.on("request", (request) => requests.push(request.url()));
  page.on("pageerror", (error) => pageErrors.push(String(error)));
  await page.goto(`chrome-extension://${session.extensionId}/viewer/viewer.html`);
  await page.bringToFront();
  return { page, requests, pageErrors };
};

const assertCleanViewer = (viewer: ViewerPage) => {
  assert.deepEqual(viewer.pageErrors, [], "뷰어에서 처리되지 않은 예외가 없어야 한다");
  assert.deepEqual(viewer.requests.filter((url) => !isAllowedRequest(url)), [], "확장 출처 밖으로 요청이 나가면 안 된다");
};

const withViewer = async (run: (viewer: ViewerPage) => Promise<void>) => {
  const viewer = await openViewer();
  try {
    await run(viewer);
    assertCleanViewer(viewer);
  } finally {
    await viewer.page.close();
  }
};

interface PageSize {
  width: number;
  height: number;
}

const LANDSCAPE: PageSize = { width: 1600, height: 900 };
const PORTRAIT: PageSize = { width: 900, height: 1600 };

// One section per page, each on its own named @page size. body margin 0 keeps Chrome from adding a blank page (L11).
const deckHtml = (sizes: PageSize[]) => {
  const pageRules = sizes
    .map(({ width, height }, index) => `@page p${index} { size: ${width}px ${height}px; margin: 0 } .p${index} { page: p${index}; width: ${width}px; height: ${height}px }`)
    .join("\n");
  const sections = sizes.map((_, index) => `<section class="p${index}">Page ${index + 1}</section>`).join("");
  return `<!doctype html><html><head><meta charset="utf-8"><style>
    body { margin: 0 }
    section { box-sizing: border-box; padding: 80px; font: 160px sans-serif; background: #fff; overflow: hidden }
    section + section { break-before: page }
    ${pageRules}
  </style></head><body>${sections}</body></html>`;
};

const uniformDeck = (count: number) => makePdf(deckHtml(Array.from({ length: count }, () => LANDSCAPE)));

const writePdf = async (name: string, bytes: Uint8Array) => {
  const filePath = path.join(tempDir, name);
  await writeFile(filePath, bytes);
  return filePath;
};

const generated = new Map<string, Promise<string>>();
const generatedPdf = (name: string, make: () => Promise<Uint8Array>) => {
  if (!generated.has(name)) generated.set(name, make().then((bytes) => writePdf(name, bytes)));
  return generated.get(name)!;
};
const threePagePdf = () => generatedPdf("three.pdf", () => uniformDeck(3));

const chooseFile = async (page: Page, filePath: string) => {
  const input = await page.$("#file-input");
  assert.ok(input, "파일 입력 요소(#file-input)가 있어야 한다");
  await input.uploadFile(filePath);
};

const dropFile = (page: Page, bytes: Uint8Array, name: string) =>
  page.evaluate(
    (base64: string, fileName: string) => {
      const data = Uint8Array.from(atob(base64), (character) => character.charCodeAt(0));
      const transfer = new DataTransfer();
      transfer.items.add(new File([data], fileName, { type: "application/pdf" }));
      document.body.dispatchEvent(new DragEvent("dragover", { dataTransfer: transfer, bubbles: true, cancelable: true }));
      const drop = new DragEvent("drop", { dataTransfer: transfer, bubbles: true, cancelable: true });
      document.body.dispatchEvent(drop);
      return drop.defaultPrevented;
    },
    Buffer.from(bytes).toString("base64"),
    name,
  );

const waitRendered = (page: Page, pageNumber: number) =>
  page.waitForFunction(
    (expected: number) => document.querySelector<HTMLElement>("#stage")?.dataset.renderedPage === String(expected),
    { timeout: RENDER_TIMEOUT_MS },
    pageNumber,
  );

const indicatorText = (page: Page) => page.$eval("#page-indicator", (element) => element.textContent?.trim());

const expectPage = async (page: Page, pageNumber: number, total: number) => {
  await waitRendered(page, pageNumber);
  assert.equal(await indicatorText(page), `${pageNumber} / ${total}`);
};

const darkPixelCount = (page: Page) =>
  page.$eval("#stage canvas", (element) => {
    const canvas = element as HTMLCanvasElement;
    const { data } = canvas.getContext("2d")!.getImageData(0, 0, canvas.width, canvas.height);
    let dark = 0;
    for (let index = 0; index < data.length; index += 4) if (data[index]! < 128) dark += 1;
    return dark;
  });

test("load: 파일 선택으로 PDF를 열면 첫 쪽이 렌더되고 #page-indicator가 1 / N이다", { timeout: TEST_TIMEOUT_MS }, async () => {
  const filePath = await threePagePdf();
  await withViewer(async ({ page }) => {
    await chooseFile(page, filePath);
    await expectPage(page, 1, 3);
    assert.ok((await darkPixelCount(page)) > 0, "첫 쪽 캔버스에 글자가 그려져야 한다");
  });
});

const press = async (page: Page, key: KeyInput, modifier?: KeyInput) => {
  if (modifier) await page.keyboard.down(modifier);
  await page.keyboard.press(key);
  if (modifier) await page.keyboard.up(modifier);
};

const recordDefaultPrevented = (page: Page) =>
  page.evaluate(() => {
    const record: Array<{ key: string; prevented: boolean }> = [];
    (window as unknown as { keyRecord: typeof record }).keyRecord = record;
    window.addEventListener("keydown", (event) => record.push({ key: event.key, prevented: event.defaultPrevented }));
  });

const readDefaultPrevented = (page: Page) =>
  page.evaluate(() => (window as unknown as { keyRecord: Array<{ key: string; prevented: boolean }> }).keyRecord.splice(0));

test("드롭으로 연 문서를 키로 이동하고 경계에서 멈추며, 수정 키와 입력 요소 포커스는 건드리지 않는다", { timeout: TEST_TIMEOUT_MS }, async () => {
  const total = 5;
  const bytes = await uniformDeck(total);
  await withViewer(async ({ page }) => {
    assert.equal(await dropFile(page, bytes, "five.pdf"), true, "드롭 기본 동작(탭 이동)을 막아야 한다");
    await expectPage(page, 1, total);

    const steps: Array<[KeyInput, number, KeyInput?]> = [
      ["ArrowLeft", 1],
      ["PageUp", 1],
      ["Space", 1, "Shift"],
      ["ArrowRight", 2],
      ["ArrowDown", 3],
      ["Space", 4],
      ["PageDown", 5],
      ["ArrowRight", 5],
      ["Space", 5],
      ["PageDown", 5],
      ["ArrowLeft", 4],
      ["ArrowUp", 3],
      ["PageUp", 2],
      ["Space", 1, "Shift"],
      ["End", 5],
      ["Home", 1],
    ];
    for (const [key, expected, modifier] of steps) {
      await press(page, key, modifier);
      await expectPage(page, expected, total);
    }

    await recordDefaultPrevented(page);
    await press(page, "ArrowRight", "Control");
    await press(page, "ArrowRight", "Alt");
    await press(page, "KeyA");
    await press(page, "ArrowRight");
    await expectPage(page, 2, total);
    assert.deepEqual(await readDefaultPrevented(page), [
      { key: "Control", prevented: false },
      { key: "ArrowRight", prevented: false },
      { key: "Alt", prevented: false },
      { key: "ArrowRight", prevented: false },
      { key: "a", prevented: false },
      { key: "ArrowRight", prevented: true },
    ]);

    await page.evaluate(() => {
      const input = document.createElement("input");
      input.id = "probe-input";
      document.body.append(input);
      input.focus();
    });
    await press(page, "ArrowRight");
    await press(page, "End");
    await page.$eval("#probe-input", (input) => (input as HTMLInputElement).blur());
    await press(page, "ArrowRight");
    await expectPage(page, 3, total);
  });
});

test("F 키를 눌러도 뷰어가 정상이고, PODIUM_E2E_FULLSCREEN=1이면 전체화면이 켜지고 꺼진다", { timeout: TEST_TIMEOUT_MS }, async () => {
  const filePath = await threePagePdf();
  await withViewer(async ({ page }) => {
    await chooseFile(page, filePath);
    await expectPage(page, 1, 3);
    await press(page, "ArrowRight");
    await expectPage(page, 2, 3);
    await press(page, "KeyF");
    if (CHECK_FULLSCREEN) {
      await page.waitForFunction(() => document.fullscreenElement !== null, { timeout: RENDER_TIMEOUT_MS });
    }
    await expectPage(page, 2, 3);
    await press(page, "ArrowRight");
    await expectPage(page, 3, 3);
    assert.equal(await page.$eval("#stage", (stage) => (stage as HTMLElement).hidden), false);
    assert.ok((await darkPixelCount(page)) > 0);
    if (CHECK_FULLSCREEN) {
      await press(page, "KeyF");
      await page.waitForFunction(() => document.fullscreenElement === null, { timeout: RENDER_TIMEOUT_MS });
      await press(page, "KeyF");
      await page.waitForFunction(() => document.fullscreenElement !== null, { timeout: RENDER_TIMEOUT_MS });
      await press(page, "Escape");
      await page.waitForFunction(() => document.fullscreenElement === null, { timeout: RENDER_TIMEOUT_MS });
      await expectPage(page, 3, 3);
    }
  });
});

const ERROR_CASES = [
  { fixture: "empty.pdf", message: STRINGS.errorEmpty },
  { fixture: "not-a-pdf.pdf", message: STRINGS.errorNotPdf },
  { fixture: "corrupt.pdf", message: STRINGS.errorInvalid },
  { fixture: "encrypted.pdf", message: STRINGS.errorPassword },
];

test("크기 0, 비PDF, 손상, 암호 PDF는 각자의 문구와 다른 파일 선택 버튼을 보이고, 그 버튼으로 다시 열 수 있다", { timeout: TEST_TIMEOUT_MS }, async () => {
  assert.match(STRINGS.errorPassword, /암호가 걸린 PDF는 이 버전에서 열 수 없습니다/);
  const validPath = await threePagePdf();
  await withViewer(async ({ page }) => {
    for (const { fixture, message } of ERROR_CASES) {
      await chooseFile(page, path.join(FIXTURE_DIR, fixture));
      await page.waitForFunction(
        (expected: string) => document.querySelector("#error-message")?.textContent === expected,
        { timeout: RENDER_TIMEOUT_MS },
        message,
      );
      const button = await page.$eval("#error-choose", (element) => ({
        text: element.textContent,
        visible: (element as HTMLElement).checkVisibility(),
      }));
      assert.deepEqual(button, { text: "다른 파일 선택", visible: true }, `${fixture}: 다른 파일 선택 버튼`);
      assert.equal(await page.$eval("#stage", (stage) => (stage as HTMLElement).hidden), true, `${fixture}: 쪽 화면은 숨긴다`);
    }

    const [chooser] = await Promise.all([page.waitForFileChooser(), page.click("#error-choose")]);
    await chooser.accept([validPath]);
    await expectPage(page, 1, 3);
  });
});

const canvasBox = (page: Page) =>
  page.$eval("#stage canvas", (element) => {
    const canvas = element as HTMLCanvasElement;
    const box = canvas.getBoundingClientRect();
    return {
      cssWidth: box.width,
      cssHeight: box.height,
      pixelWidth: canvas.width,
      viewWidth: window.innerWidth,
      viewHeight: window.innerHeight,
      pixelRatio: window.devicePixelRatio,
    };
  });

const assertFitted = async (page: Page, size: PageSize, label: string) => {
  const box = await canvasBox(page);
  const scale = Math.min(box.viewWidth / size.width, box.viewHeight / size.height);
  assert.ok(Math.abs(box.cssWidth - size.width * scale) <= 1, `${label}: 폭 ${JSON.stringify(box)}`);
  assert.ok(Math.abs(box.cssHeight - size.height * scale) <= 1, `${label}: 높이 ${JSON.stringify(box)}`);
  assert.ok(Math.abs(box.pixelWidth - box.cssWidth * box.pixelRatio) <= box.pixelRatio + 1, `${label}: devicePixelRatio 반영`);
};

test("가로·세로가 섞인 문서와 창 크기 변경에서도 각 쪽을 화면에 맞춘다", { timeout: TEST_TIMEOUT_MS }, async () => {
  const sizes = [LANDSCAPE, PORTRAIT, LANDSCAPE];
  const filePath = await writePdf("mixed.pdf", await makePdf(deckHtml(sizes)));
  await withViewer(async ({ page }) => {
    await chooseFile(page, filePath);
    for (const [index, size] of sizes.entries()) {
      if (index > 0) await press(page, "ArrowRight");
      await expectPage(page, index + 1, sizes.length);
      await assertFitted(page, size, `${index + 1}쪽`);
    }
    await press(page, "ArrowLeft");
    await expectPage(page, 2, sizes.length);
    const before = await canvasBox(page);
    await page.setViewport({ width: 700, height: 500 });
    await page.waitForFunction(
      (previousHeight: number) => document.querySelector("#stage canvas")!.getBoundingClientRect().height !== previousHeight,
      { timeout: RENDER_TIMEOUT_MS },
      before.cssHeight,
    );
    await expectPage(page, 2, sizes.length);
    await assertFitted(page, PORTRAIT, "창 크기 변경 뒤 2쪽");
  });
});

const renderCount = (page: Page) => page.$eval("#stage", (stage) => Number((stage as HTMLElement).dataset.renderCount));
const canvasCount = (page: Page) => page.$$eval("canvas", (canvases) => canvases.length);

const timeMove = async (page: Page, key: KeyInput, pageNumber: number) => {
  const started = performance.now();
  await press(page, key);
  await expectPage(page, pageNumber, LONG_DOCUMENT_PAGES);
  return performance.now() - started;
};

test("300쪽 문서는 현재 쪽과 다음 쪽만 렌더하고 이동이 제한 시간 안에 끝난다", { timeout: TEST_TIMEOUT_MS }, async () => {
  const filePath = await generatedPdf("long.pdf", () => uniformDeck(LONG_DOCUMENT_PAGES));
  await withViewer(async ({ page }) => {
    await chooseFile(page, filePath);
    await expectPage(page, 1, LONG_DOCUMENT_PAGES);
    assert.equal(await canvasCount(page), 1, "화면에는 현재 쪽 캔버스 하나만 있다");

    const moveTimes = [
      await timeMove(page, "End", LONG_DOCUMENT_PAGES),
      await timeMove(page, "Home", 1),
      await timeMove(page, "ArrowRight", 2),
      await timeMove(page, "ArrowRight", 3),
    ];
    for (const elapsed of moveTimes) assert.ok(elapsed < LONG_DOCUMENT_MOVE_LIMIT_MS, `이동 시간 ${Math.round(elapsed)}ms`);

    const rapidPresses = 20;
    const started = performance.now();
    for (let index = 0; index < rapidPresses; index += 1) await page.keyboard.press("ArrowRight");
    await expectPage(page, 3 + rapidPresses, LONG_DOCUMENT_PAGES);
    assert.ok(performance.now() - started < LONG_DOCUMENT_MOVE_LIMIT_MS, "연속 이동도 제한 시간 안에 끝난다");

    const renders = await renderCount(page);
    assert.ok(renders <= 2 * (moveTimes.length + rapidPresses + 1), `렌더 횟수 ${renders}는 이동 수에 비례해야 한다`);
    assert.ok(renders < LONG_DOCUMENT_PAGES / 4, `렌더 횟수 ${renders}: 모든 쪽을 그리면 안 된다`);
    assert.equal(await canvasCount(page), 1);
  });
});

const sampleColor = (page: Page, xRatio: number, yRatio: number) =>
  page.$eval(
    "#stage canvas",
    (element, x: number, y: number) => {
      const canvas = element as HTMLCanvasElement;
      const pixel = canvas.getContext("2d")!.getImageData(Math.round(canvas.width * x), Math.round(canvas.height * y), 1, 1).data;
      return [pixel[0]!, pixel[1]!, pixel[2]!];
    },
    xRatio,
    yRatio,
  );

const darkPixelsIn = (page: Page, region: { left: number; top: number; right: number; bottom: number }) =>
  page.$eval(
    "#stage canvas",
    (element, area: { left: number; top: number; right: number; bottom: number }) => {
      const canvas = element as HTMLCanvasElement;
      const x = Math.round(canvas.width * area.left);
      const y = Math.round(canvas.height * area.top);
      const width = Math.round(canvas.width * (area.right - area.left));
      const height = Math.round(canvas.height * (area.bottom - area.top));
      const { data } = canvas.getContext("2d")!.getImageData(x, y, width, height);
      let dark = 0;
      for (let index = 0; index < data.length; index += 4) if (data[index]! < 128) dark += 1;
      return dark;
    },
    region,
  );

// fonts-and-colors.pdf (800x600pt): ICC red square at x 40..200, CMYK cyan square at x 600..760, Korean baseline 420,
// Helvetica baseline 300, ZapfDingbats at x 300 baseline 100. In browsers pdf.js fetches standard_fonts only for
// Symbol and ZapfDingbats; Helvetica is drawn with a system font.
test("폰트를 넣지 않은 한글·Helvetica·ZapfDingbats와 ICCBased·CMYK 색을 cMap과 표준 폰트로 확장 출처 안에서 렌더한다", { timeout: TEST_TIMEOUT_MS }, async () => {
  await withViewer(async ({ page, requests }) => {
    await chooseFile(page, path.join(FIXTURE_DIR, "fonts-and-colors.pdf"));
    await expectPage(page, 1, 1);

    const pdfjsRequests = requests.filter((url) => url.includes("/pdfjs/")).map((url) => url.replace(/^.*\/pdfjs\//, ""));
    assert.ok(pdfjsRequests.includes("cmaps/UniKS-UCS2-H.bcmap"), `cMap 요청: ${JSON.stringify(pdfjsRequests)}`);
    assert.ok(pdfjsRequests.includes("standard_fonts/FoxitDingbats.pfb"), `표준 폰트 요청: ${JSON.stringify(pdfjsRequests)}`);
    assert.ok(!pdfjsRequests.some((file) => file.endsWith(".wasm")), "useWasm:false에서는 .wasm을 요청하지 않는다");

    const iccRed = await sampleColor(page, 0.15, 0.8);
    assert.ok(iccRed[0] > 200 && iccRed[1] < 60 && iccRed[2] < 60, `ICCBased 빨강: ${iccRed}`);
    const cmykCyan = await sampleColor(page, 0.85, 0.8);
    assert.ok(cmykCyan[0] < 100 && cmykCyan[2] > 150, `CMYK 청록: ${cmykCyan}`);
    assert.ok((await darkPixelsIn(page, { left: 0.05, top: 0.17, right: 0.55, bottom: 0.31 })) > 500, "한글 글자가 그려져야 한다");
    assert.ok((await darkPixelsIn(page, { left: 0.05, top: 0.37, right: 0.7, bottom: 0.51 })) > 500, "Helvetica 글자가 그려져야 한다");
    assert.ok((await darkPixelsIn(page, { left: 0.36, top: 0.69, right: 0.72, bottom: 0.86 })) > 500, "ZapfDingbats 글자가 그려져야 한다");
  });
});

// jpx.pdf (240x240pt) draws split.jp2 (left red, right blue) at 20..220. The repo ships no .wasm (D7).
test("JPX 이미지는 .wasm 없이 useWasm:false에서 openjpeg nowasm 대체로 렌더한다", { timeout: TEST_TIMEOUT_MS }, async () => {
  await withViewer(async ({ page, requests }) => {
    await chooseFile(page, path.join(FIXTURE_DIR, "jpx.pdf"));
    await expectPage(page, 1, 1);
    const pdfjsRequests = requests.filter((url) => url.includes("/pdfjs/")).map((url) => url.replace(/^.*\/pdfjs\//, ""));
    assert.ok(pdfjsRequests.includes("wasm/openjpeg_nowasm_fallback.js"), `대체 모듈 요청: ${JSON.stringify(pdfjsRequests)}`);
    assert.ok(!pdfjsRequests.some((file) => file.endsWith(".wasm")), "useWasm:false에서는 .wasm을 요청하지 않는다");
    const left = await sampleColor(page, 0.29, 0.5);
    const right = await sampleColor(page, 0.71, 0.5);
    assert.ok(left[0] > 150 && left[2] < 100, `JPX 왼쪽 빨강: ${left}`);
    assert.ok(right[2] > 150 && right[0] < 100, `JPX 오른쪽 파랑: ${right}`);
  });
});
