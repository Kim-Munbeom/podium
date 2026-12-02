import { after, before, test } from "node:test";
import assert from "node:assert/strict";
import http from "node:http";
import type { AddressInfo } from "node:net";
import { readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { pathToFileURL } from "node:url";
import type { Page } from "puppeteer";
import { STRINGS as ONBOARDING_STRINGS } from "../../src/onboarding/strings.ts";
import { STRINGS as POPUP_STRINGS } from "../../src/popup/strings.ts";
import { launchBrowser, makeTempDir, outDir, removeTempDir, repoRoot } from "./helpers/index.ts";
import type { ExtensionSession } from "./helpers/index.ts";

const TEST_TIMEOUT_MS = 180_000;
const WAIT_TIMEOUT_MS = 10_000;
const POLL_MS = 100;
const POPUP_PAGE = "popup/popup.html";
const ONBOARDING_PAGE = "onboarding/onboarding.html";
const VIEWER_PAGE = "viewer/viewer.html";
const FIXTURE_DIR = path.join(repoRoot, "tests", "fixtures", "decks");
const RESTRICTED_PAGE = "chrome://version/";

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

const extensionUrl = (page: string) => `chrome-extension://${session.extensionId}/${page}`;

const fixtureUrl = (name: string) => pathToFileURL(path.join(FIXTURE_DIR, name)).href;

const SLIDE_STYLE = `<style>
  html, body { margin: 0; background: #f3f4f6; }
  section.slide { box-sizing: border-box; width: 1920px; height: 1080px; overflow: hidden; margin: 0 auto 24px; padding: 80px;
    background: #fff; font: 40px/1.5 system-ui, sans-serif; }
</style>`;

const deckHtml = ({ bodyAttributes = "" } = {}) =>
  `<!doctype html><html lang="ko"><head><meta charset="utf-8"><title>진입점 덱</title>${SLIDE_STYLE}</head><body ${bodyAttributes}>
  <section class="slide" id="e1"><h1>첫 장</h1><p data-step>가</p></section>
  <section class="slide" id="e2"><h1>둘째 장</h1></section>
  <section class="slide" id="draft" data-skip><h1>초안</h1></section>
  <section class="slide" id="e3"><h1>셋째 장</h1></section>
</body></html>`;

const DECK_SLIDES = 3;

const writeDeck = async (name: string, html = deckHtml()) => {
  const filePath = path.join(tempDir, name);
  await writeFile(filePath, html);
  return pathToFileURL(filePath).href;
};

const delay = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

const waitFor = async <T>(read: () => Promise<T>, matches: (value: T) => boolean, label: string) => {
  const deadline = Date.now() + WAIT_TIMEOUT_MS;
  let value = await read();
  while (!matches(value)) {
    assert.ok(Date.now() < deadline, `${label}: 기다리다 시간이 지났다: ${JSON.stringify(value)}`);
    await delay(POLL_MS);
    value = await read();
  }
  return value;
};

interface PageLog {
  requests: string[];
  errors: string[];
}

const recordPage = (page: Page): PageLog => {
  const log: PageLog = { requests: [], errors: [] };
  page.on("request", (request) => log.requests.push(request.url()));
  page.on("pageerror", (error) => log.errors.push(`pageerror: ${String(error)}`));
  page.on("console", (message) => {
    if (message.type() === "error") log.errors.push(`console: ${message.text()}`);
  });
  page.on("dialog", (dialog) => {
    log.errors.push(`dialog: ${dialog.message()}`);
    void dialog.dismiss();
  });
  return log;
};

// I1: only the deck itself, the extension, and in-memory URLs may be requested.
const isAllowedRequest = (url: string, allowedOrigins: string[]) =>
  url.startsWith("file:") ||
  url.startsWith(`chrome-extension://${session.extensionId}/`) ||
  url.startsWith("data:") ||
  url.startsWith("blob:") ||
  allowedOrigins.some((origin) => url.startsWith(`${origin}/`));

const assertClean = (logs: PageLog[], allowedOrigins: string[] = []) => {
  for (const log of logs) {
    assert.deepEqual(log.errors, [], "콘솔 오류, pageerror, 대화상자가 없어야 한다");
    assert.deepEqual(log.requests.filter((url) => !isAllowedRequest(url, allowedOrigins)), [], "외부 요청이 없어야 한다(I1)");
  }
  assert.deepEqual(session.workerErrors, [], "서비스 워커 오류가 없어야 한다");
};

interface Popup {
  page: Page;
  log: PageLog;
}

const popupTargetOpen = () => session.browser.targets().some((target) => target.url() === extensionUrl(POPUP_PAGE));

const openPopup = async (deck: Page): Promise<Popup> => {
  await deck.bringToFront();
  await deck.triggerExtensionAction(session.extension);
  const target = await session.browser.waitForTarget((candidate) => candidate.url() === extensionUrl(POPUP_PAGE), {
    timeout: WAIT_TIMEOUT_MS,
  });
  const page = await target.asPage();
  const log = recordPage(page);
  await page.waitForFunction(() => document.readyState === "complete", { timeout: WAIT_TIMEOUT_MS });
  return { page, log };
};

const closePopup = async (popup: Popup) => {
  if (!popup.page.isClosed()) await popup.page.close();
};

const waitForPopupClosed = (popup: Popup) =>
  waitFor(async () => popup.page.isClosed() || !popupTargetOpen(), (closed) => closed, "팝업 닫힘");

interface PopupView {
  notice: string | null;
  settingsShown: boolean;
  settingsNoteShown: boolean;
  warnings: string[] | null;
}

const readPopup = (popup: Popup): Promise<PopupView> =>
  popup.page.evaluate(() => {
    const shown = (id: string) => document.getElementById(id)?.checkVisibility() ?? false;
    return {
      notice: shown("notice") ? (document.getElementById("notice-message")?.textContent ?? "") : null,
      settingsShown: shown("open-settings"),
      settingsNoteShown: shown("settings-note"),
      warnings: shown("warnings") ? Array.from(document.querySelectorAll("#warning-list li"), (item) => item.textContent ?? "") : null,
    };
  });

const popupTabId = (popup: Popup) =>
  popup.page.evaluate(async () => (await chrome.tabs.query({ active: true, currentWindow: true }))[0]?.id);

const isPresenting = (page: Page) => page.evaluate(() => document.documentElement.hasAttribute("data-podium-active"));

const outerHtmlOf = (page: Page) => page.evaluate(() => document.documentElement.outerHTML);

const openDeck = async (url: string) => {
  const page = await session.browser.newPage();
  const log = recordPage(page);
  await page.goto(url, { waitUntil: "load" });
  return { page, log };
};

const pressInPopup = async (deck: Page, button: "present" | "print" | "viewer") => {
  const popup = await openPopup(deck);
  await popup.page.click(`#${button}`);
  return popup;
};

test("설치하면 온보딩 탭이 열리고 파일 URL 액세스 상태와 설정 열기 버튼을 보여 준다", { timeout: TEST_TIMEOUT_MS }, async () => {
  const target = await session.browser.waitForTarget((candidate) => candidate.url() === extensionUrl(ONBOARDING_PAGE), {
    timeout: WAIT_TIMEOUT_MS,
  });
  const page = await target.asPage();
  const log = recordPage(page);
  try {
    await page.reload({ waitUntil: "load" });
    const fileAccess = await session.worker.evaluate(() => chrome.extension.isAllowedFileSchemeAccess());
    assert.equal(fileAccess, true, "unpacked 확장의 기본값은 켜짐이다(S1)");
    const view = await page.evaluate(() => ({
      status: document.getElementById("file-access-status")?.textContent ?? "",
      emptyStrings: Array.from(document.querySelectorAll<HTMLElement>("[data-string]"))
        .filter((element) => (element.textContent ?? "").trim() === "")
        .map((element) => element.dataset.string),
      text: document.body.innerText,
      title: document.title,
    }));
    assert.equal(view.status, ONBOARDING_STRINGS.fileAccessOn);
    assert.deepEqual(view.emptyStrings, []);
    assert.equal(view.title, ONBOARDING_STRINGS.documentTitle);
    for (const required of [ONBOARDING_STRINGS.viewerNote, ONBOARDING_STRINGS.reloadNote, ONBOARDING_STRINGS.usageShortcut]) {
      assert.ok(view.text.includes(required), `온보딩에 "${required}"가 없다`);
    }

    const settingsUrl = `chrome://extensions/?id=${session.extensionId}`;
    await page.click("#open-settings");
    const settingsTarget = await session.browser.waitForTarget((candidate) => candidate.url() === settingsUrl, { timeout: WAIT_TIMEOUT_MS });
    const settingsPage = await settingsTarget.asPage();
    await settingsPage.close();
    assertClean([log]);
  } finally {
    if (!page.isClosed()) await page.close();
  }
});

test("매니페스트에 default_popup과 commands가 있고 권한은 activeTab과 scripting뿐이다", { timeout: TEST_TIMEOUT_MS }, async () => {
  const manifest = JSON.parse(await readFile(path.join(outDir(), "manifest.json"), "utf8"));
  assert.equal(manifest.action?.default_popup, POPUP_PAGE);
  assert.deepEqual(manifest.permissions, ["activeTab", "scripting"]);
  assert.equal("host_permissions" in manifest, false);
  assert.equal("optional_permissions" in manifest, false);
  assert.deepEqual(Object.keys(manifest.commands ?? {}).sort(), ["export-pdf", "start-presentation"]);
  assert.equal(manifest.commands["start-presentation"].suggested_key?.default, "Alt+Shift+P");
  assert.equal("suggested_key" in manifest.commands["export-pdf"], false, "export-pdf는 기본 키가 없다");

  const registered = await session.worker.evaluate(async () =>
    (await chrome.commands.getAll()).map(({ name, shortcut }) => ({ name, shortcut })),
  );
  console.log(`등록된 단축키: ${JSON.stringify(registered)}`);
  const names = registered.map(({ name }) => name);
  for (const name of ["start-presentation", "export-pdf"]) assert.ok(names.includes(name), `${name}가 등록되지 않았다`);

  const popupHtml = await readFile(path.join(outDir(), POPUP_PAGE), "utf8");
  const onboardingHtml = await readFile(path.join(outDir(), ONBOARDING_PAGE), "utf8");
  for (const [name, html, script] of [
    ["popup", popupHtml, "popup.js"],
    ["onboarding", onboardingHtml, "onboarding.js"],
  ] as const) {
    const scripts = html.match(/<script\b[^>]*>/g) ?? [];
    assert.deepEqual(scripts, [`<script type="module" src="${script}">`], `${name}의 스크립트 태그`);
    assert.doesNotMatch(html, /<script\b[^>]*>[^<]+<\/script>/, `${name}에 인라인 스크립트가 없다`);
    assert.doesNotMatch(html, /\son[a-z]+\s*=/i, `${name}에 인라인 이벤트 처리기가 없다`);
    assert.doesNotMatch(html, /javascript:/i, `${name}에 javascript: URL이 없다`);
  }
});

test("팝업의 발표 시작은 서비스 워커를 거쳐 발표를 시작하고 팝업을 닫는다", { timeout: TEST_TIMEOUT_MS }, async () => {
  const deck = await openDeck(await writeDeck("popup-present.html"));
  let popup: Popup | undefined;
  try {
    popup = await openPopup(deck.page);
    const labels = await popup.page.evaluate(() => ({
      present: document.getElementById("present")?.textContent,
      print: document.getElementById("print")?.textContent,
      viewer: document.getElementById("viewer")?.textContent,
      printHint: document.getElementById("print-hint")?.textContent,
      noticeShown: document.getElementById("notice")?.checkVisibility() ?? true,
    }));
    assert.deepEqual(labels, {
      present: POPUP_STRINGS.present,
      print: POPUP_STRINGS.print,
      viewer: POPUP_STRINGS.viewer,
      printHint: POPUP_STRINGS.printHint,
      noticeShown: false,
    });
    await popup.page.click("#present");
    await waitForPopupClosed(popup);
    await waitFor(() => isPresenting(deck.page), (active) => active, "발표 상태");
    const current = await deck.page.evaluate(() => document.querySelector("[data-podium-current]")?.id);
    assert.equal(current, "e1");
    await deck.page.keyboard.press("Escape");
    await waitFor(() => isPresenting(deck.page), (active) => !active, "발표 종료");
    assertClean([deck.log, popup.log]);
  } finally {
    if (popup) await closePopup(popup);
    await deck.page.close();
  }
});

test("팝업의 PDF로 내보내기는 발표를 먼저 멈추고 print.js에 start를 보낸다", { timeout: TEST_TIMEOUT_MS }, async () => {
  const deck = await openDeck(await writeDeck("popup-print.html"));
  const popups: Popup[] = [];
  const before = await outerHtmlOf(deck.page);
  // A real start would open the print dialog, so start becomes prepare + cleanup on the same injected listener.
  await session.worker.evaluate(() => {
    const scope = globalThis as unknown as Record<string, unknown>;
    const original = chrome.tabs.sendMessage;
    const calls: unknown[] = [];
    scope.podiumTestCalls = calls;
    scope.podiumTestRestore = () => {
      chrome.tabs.sendMessage = original;
    };
    const send = (tabId: number, message: unknown, options: unknown) =>
      (original as (...args: unknown[]) => Promise<unknown>).call(chrome.tabs, tabId, message, options);
    chrome.tabs.sendMessage = (async (tabId: number, message: { type?: string; action?: string }, options: unknown) => {
      const isPrintStart = message?.type === "podium/print" && message.action === "start";
      const isPresentStop = message?.type === "podium/present" && message.action === "stop";
      if (!isPrintStart) {
        if (isPresentStop) calls.push({ tabId, message, options });
        return send(tabId, message, options);
      }
      const prepared = await send(tabId, { ...message, action: "prepare" }, options);
      const cleaned = await send(tabId, { ...message, action: "cleanup" }, options);
      calls.push({ tabId, message, options, prepared, cleaned });
      return prepared;
    }) as typeof chrome.tabs.sendMessage;
  });
  try {
    const presentPopup = await pressInPopup(deck.page, "present");
    popups.push(presentPopup);
    await waitForPopupClosed(presentPopup);
    await waitFor(() => isPresenting(deck.page), (active) => active, "발표 상태");

    const printPopup = await openPopup(deck.page);
    popups.push(printPopup);
    const tabId = await popupTabId(printPopup);
    await printPopup.page.click("#print");
    await waitForPopupClosed(printPopup);
    const calls = await waitFor(
      () => session.worker.evaluate(() => (globalThis as unknown as { podiumTestCalls: unknown[] }).podiumTestCalls),
      (recorded) => recorded.length >= 2,
      "sendMessage 기록",
    );
    assert.deepEqual(calls, [
      { tabId, message: { type: "podium/present", action: "stop" }, options: { frameId: 0 } },
      {
        tabId,
        message: { type: "podium/print", action: "start" },
        options: { frameId: 0 },
        prepared: { ok: true, pages: DECK_SLIDES, warnings: [] },
        cleaned: { ok: true, pages: DECK_SLIDES, warnings: [] },
      },
    ]);
    assert.equal(await isPresenting(deck.page), false, "인쇄 전에 발표가 끝나야 한다");
    assert.equal(await outerHtmlOf(deck.page), before, "발표 종료와 인쇄 정리 뒤 문서가 처음과 같아야 한다(I2)");
    assertClean([deck.log, ...popups.map(({ log }) => log)]);
  } finally {
    await session.worker.evaluate(() => (globalThis as unknown as { podiumTestRestore?: () => void }).podiumTestRestore?.());
    for (const popup of popups) await closePopup(popup);
    await deck.page.close();
  }
});

test("팝업의 PDF 보기는 뷰어 탭을 열고 팝업을 닫는다", { timeout: TEST_TIMEOUT_MS }, async () => {
  const deck = await openDeck(await writeDeck("popup-viewer.html"));
  let popup: Popup | undefined;
  try {
    popup = await pressInPopup(deck.page, "viewer");
    const target = await session.browser.waitForTarget((candidate) => candidate.url() === extensionUrl(VIEWER_PAGE), {
      timeout: WAIT_TIMEOUT_MS,
    });
    await waitForPopupClosed(popup);
    const viewer = await target.asPage();
    await viewer.close();
    assert.equal(await isPresenting(deck.page), false, "PDF 보기는 덱 탭에 주입하지 않는다");
    assertClean([deck.log, popup.log]);
  } finally {
    if (popup) await closePopup(popup);
    await deck.page.close();
  }
});

test("슬라이드가 없거나 모두 data-skip이면 팝업에 안내를 보이고 페이지를 바꾸지 않는다", { timeout: TEST_TIMEOUT_MS }, async () => {
  const cases = [
    { fixture: "empty.html", message: POPUP_STRINGS.noSlides },
    { fixture: "all-skipped.html", message: POPUP_STRINGS.allSkipped },
  ];
  for (const { fixture, message } of cases) {
    for (const button of ["present", "print"] as const) {
      const deck = await openDeck(fixtureUrl(fixture));
      const before = await outerHtmlOf(deck.page);
      let popup: Popup | undefined;
      try {
        popup = await pressInPopup(deck.page, button);
        const view = await waitFor(() => readPopup(popup!), (current) => current.notice !== null, `${fixture} ${button} 안내`);
        assert.deepEqual(view, { notice: message, settingsShown: false, settingsNoteShown: false, warnings: null }, `${fixture} ${button}`);
        assert.equal(popupTargetOpen(), true, "실패하면 팝업은 열린 채로 안내한다");
        assert.equal(await outerHtmlOf(deck.page), before, `${fixture} ${button}: 페이지가 바뀌면 안 된다`);
        assertClean([deck.log, popup.log]);
      } finally {
        if (popup) await closePopup(popup);
        await deck.page.close();
      }
    }
  }
});

test("경고가 있는 덱은 발표를 시작하고 팝업에 경고를 보인다", { timeout: TEST_TIMEOUT_MS }, async () => {
  const deck = await openDeck(await writeDeck("warning.html", deckHtml({ bodyAttributes: 'data-aspect="16x9"' })));
  let popup: Popup | undefined;
  try {
    popup = await pressInPopup(deck.page, "present");
    const view = await waitFor(() => readPopup(popup!), (current) => current.warnings !== null, "경고 표시");
    assert.equal(view.notice, null);
    assert.equal(view.warnings?.length, 1);
    assert.match(view.warnings?.[0] ?? "", /16x9/);
    assert.equal(await isPresenting(deck.page), true, "경고는 발표를 막지 않는다");
    await closePopup(popup);
    await deck.page.bringToFront();
    await deck.page.keyboard.press("Escape");
    await waitFor(() => isPresenting(deck.page), (active) => !active, "발표 종료");
    assertClean([deck.log, popup.log]);
  } finally {
    if (popup) await closePopup(popup);
    await deck.page.close();
  }
});

test("chrome:// 페이지에서는 denied와 fileAccess:true로 제한 페이지 안내만 보인다", { timeout: TEST_TIMEOUT_MS }, async () => {
  const page = await session.browser.newPage();
  await page.goto(RESTRICTED_PAGE, { waitUntil: "load" });
  let popup: Popup | undefined;
  try {
    popup = await openPopup(page);
    const tabId = await popupTabId(popup);
    assert.equal(typeof tabId, "number");
    for (const mode of ["present", "print"]) {
      const response = await popup.page.evaluate(
        (runMode: string, targetTabId: number) => chrome.runtime.sendMessage({ type: "podium/run", mode: runMode, tabId: targetTabId }),
        mode,
        tabId!,
      );
      assert.deepEqual(response, { ok: false, reason: "denied", fileAccess: true }, mode);
    }
    await popup.page.click("#present");
    const view = await waitFor(() => readPopup(popup!), (current) => current.notice !== null, "제한 페이지 안내");
    assert.deepEqual(view, { notice: POPUP_STRINGS.deniedRestricted, settingsShown: false, settingsNoteShown: false, warnings: null });
    assertClean([popup.log]);
  } finally {
    if (popup) await closePopup(popup);
    await page.close();
  }
});

test("127.0.0.1 로컬 http 덱도 activeTab만으로 팝업에서 발표를 시작한다", { timeout: TEST_TIMEOUT_MS }, async () => {
  // Without an icon link Chrome requests /favicon.ico, and the 404 shows up as a console error.
  const html = deckHtml().replace("<title>", '<link rel="icon" href="data:,"><title>');
  const server = http.createServer((request, response) => {
    if (request.url !== "/deck.html") {
      response.writeHead(404).end();
      return;
    }
    response.writeHead(200, { "content-type": "text/html; charset=utf-8" }).end(html);
  });
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  const origin = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  const deck = await openDeck(`${origin}/deck.html`);
  let popup: Popup | undefined;
  try {
    popup = await pressInPopup(deck.page, "present");
    await waitForPopupClosed(popup);
    await waitFor(() => isPresenting(deck.page), (active) => active, "http 덱 발표 상태");
    await deck.page.keyboard.press("Escape");
    await waitFor(() => isPresenting(deck.page), (active) => !active, "발표 종료");
    assertClean([deck.log, popup.log], [origin]);
  } finally {
    if (popup) await closePopup(popup);
    await deck.page.close();
    server.closeAllConnections();
    await new Promise<void>((resolve) => server.close(() => resolve()));
  }
});
