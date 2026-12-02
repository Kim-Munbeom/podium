import { after, before, test } from "node:test";
import assert from "node:assert/strict";
import { readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { pathToFileURL } from "node:url";
import type { CDPSession, KeyInput, Page, Target } from "puppeteer";
import { STRINGS as HUD_STRINGS } from "../../src/content/present/strings.ts";
import { STRINGS } from "../../src/presenter/strings.ts";
import { activate, injectAndSend, launchBrowser, makeTempDir, outDir, removeTempDir, repoRoot } from "./helpers/index.ts";
import type { ExtensionSession } from "./helpers/index.ts";

const TEST_TIMEOUT_MS = 180_000;
const WAIT_TIMEOUT_MS = 10_000;
const POLL_MS = 100;
const PRESENT_FILES = ["content/present/present.js"];
const PRESENTER_PAGE = "presenter/presenter.html";
const PORT_NAME = "podium-presenter";
const FIXTURE_DIR = path.join(repoRoot, "tests", "fixtures", "decks");
const ELAPSED_PATTERN = /^(?:(\d+):)?(\d{2}):(\d{2})$/;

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

const presenterBase = () => `chrome-extension://${session.extensionId}/${PRESENTER_PAGE}`;

const fixtureUrl = (name: string) => pathToFileURL(path.join(FIXTURE_DIR, name)).href;

const SLIDE_STYLE = `<style>
  html, body { margin: 0; background: #f3f4f6; }
  section.slide { box-sizing: border-box; width: 1920px; height: 1080px; overflow: hidden; margin: 0 auto 24px; padding: 80px;
    background: #fff; font: 40px/1.5 system-ui, sans-serif; }
  section.slide aside.notes { display: none; }
</style>`;

const SYNC_BODY = `
  <section class="slide" id="s1" data-notes="첫 장 노트"><h1>첫 장</h1><p data-step id="s1a">가</p><p data-step id="s1b">나</p></section>
  <section class="slide" id="s2"><h1>둘째 장</h1><aside class="notes">둘째 노트 첫 줄
    둘째 줄</aside></section>
  <section class="slide" id="draft" data-skip><h1>초안</h1></section>
  <section class="slide" id="s3"><h1>셋째 장</h1><p data-step id="s3a">다</p></section>
  <p id="outside">슬라이드 밖 문단</p>`;

const SYNC_TITLE = "동기화 덱";

const AUTHOR_KEYS_SCRIPT = `<script>
  window.seenKeys = [];
  window.authorKeys = [];
  window.addEventListener("keydown", (event) => window.seenKeys.push(event), true);
  document.addEventListener("keydown", (event) => window.authorKeys.push("document:" + event.key));
  window.addEventListener("keydown", (event) => window.authorKeys.push("window:" + event.key));
  document.body.addEventListener("keydown", (event) => window.authorKeys.push("body:" + event.key));
</script>`;

const syncDeck = async ({ name = "sync.html", extraBody = "" } = {}) => {
  const filePath = path.join(tempDir, name);
  await writeFile(
    filePath,
    `<!doctype html><html lang="ko"><head><meta charset="utf-8"><title>${SYNC_TITLE}</title>${SLIDE_STYLE}</head><body>${SYNC_BODY}${extraBody}</body></html>`,
  );
  return pathToFileURL(filePath).href;
};

// I1: only the deck file, the extension itself, and in-memory URLs may be requested.
const isAllowedRequest = (url: string) =>
  url.startsWith("file:") || url.startsWith(`chrome-extension://${session.extensionId}/`) || url.startsWith("data:") || url.startsWith("blob:");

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

interface DeckPage {
  page: Page;
  tabId: number;
  log: PageLog;
}

interface PresenterPage {
  page: Page;
  log: PageLog;
}

interface Run {
  deck: DeckPage;
  presenters: PresenterPage[];
}

const closePresenterWindows = () =>
  session.worker.evaluate(async () => {
    for (const window of await chrome.windows.getAll({ windowTypes: ["popup"] })) {
      if (window.id !== undefined) await chrome.windows.remove(window.id);
    }
  });

const assertClean = (run: Run) => {
  assert.deepEqual(run.deck.log.errors.filter((error) => error.startsWith("pageerror")), [], "발표 탭에서 처리되지 않은 예외가 없어야 한다");
  assert.deepEqual(run.deck.log.requests.filter((url) => !isAllowedRequest(url)), [], "발표 탭에서 외부 요청이 없어야 한다(I1)");
  for (const presenter of run.presenters) {
    assert.deepEqual(presenter.log.errors, [], "발표자 창에 콘솔 오류, pageerror, 대화상자가 없어야 한다");
    assert.deepEqual(presenter.log.requests.filter((url) => !isAllowedRequest(url)), [], "발표자 창에서 외부 요청이 없어야 한다");
  }
  assert.deepEqual(session.workerErrors, [], "서비스 워커 오류가 없어야 한다");
};

const withDeck = async (url: string, run: (current: Run) => Promise<void>) => {
  const page = await session.browser.newPage();
  const log = recordPage(page);
  await page.goto(url, { waitUntil: "load" });
  const tabId = await activate(page, session.extension);
  const current: Run = { deck: { page, tabId, log }, presenters: [] };
  try {
    await run(current);
    assertClean(current);
  } finally {
    if (!page.isClosed()) await page.close();
    await closePresenterWindows();
  }
};

interface PresentResponse {
  ok: boolean;
  active?: boolean;
  reason?: string;
}

const present = async (deck: DeckPage, action: "start" | "stop") => {
  const response = (await injectAndSend(session.worker, deck.tabId, PRESENT_FILES, { type: "podium/present", action })) as PresentResponse;
  assert.equal(response.ok, true, `${action} 응답: ${JSON.stringify(response)}`);
  return response;
};

const presenterTargets = () => session.browser.targets().filter((target) => target.url().startsWith(presenterBase()));

const popupWindows = () =>
  session.worker.evaluate(async () =>
    (await chrome.windows.getAll({ windowTypes: ["popup"] })).map((window) => ({ id: window.id })),
  );

interface PresenterView {
  connected: boolean;
  problem: string | null;
  position: string;
  title: string;
  steps: string;
  notes: string;
  notesElementCount: number;
  notesWhiteSpace: string;
  notesShown: boolean;
  notesEmptyShown: boolean;
  next: string;
  elapsed: string;
  ended: boolean;
  previousDisabled: boolean;
  nextDisabled: boolean;
  documentTitle: string;
  images: number;
}

const readPresenter = (page: Page): Promise<PresenterView> =>
  page.evaluate(() => {
    const byId = (id: string) => document.getElementById(id);
    const text = (id: string) => byId(id)?.textContent ?? "";
    const shown = (id: string) => byId(id)?.checkVisibility() ?? false;
    const notes = byId("notes");
    return {
      connected: shown("console"),
      problem: shown("problem") ? text("problem-message") : null,
      position: text("position"),
      title: text("current-title"),
      steps: text("step-progress"),
      notes: notes?.textContent ?? "",
      notesElementCount: notes?.childElementCount ?? -1,
      notesWhiteSpace: notes ? getComputedStyle(notes).whiteSpace : "",
      notesShown: shown("notes"),
      notesEmptyShown: shown("notes-empty"),
      next: text("next-title"),
      elapsed: text("elapsed"),
      ended: shown("ended"),
      previousDisabled: (byId("previous") as HTMLButtonElement | null)?.disabled ?? false,
      nextDisabled: (byId("next") as HTMLButtonElement | null)?.disabled ?? false,
      documentTitle: document.title,
      images: document.images.length,
    };
  });

const waitForPresenter = async (page: Page, matches: (view: PresenterView) => boolean, label: string) => {
  const deadline = Date.now() + WAIT_TIMEOUT_MS;
  let view = await readPresenter(page);
  while (!matches(view)) {
    assert.ok(Date.now() < deadline, `${label}: 발표자 화면 조건을 기다리다 시간이 지났다: ${JSON.stringify({ ...view, notes: view.notes.slice(0, 80) })}`);
    await new Promise((resolve) => setTimeout(resolve, POLL_MS));
    view = await readPresenter(page);
  }
  return view;
};

const waitForNewPresenter = async (run: Run, known: Target[]): Promise<PresenterPage> => {
  const target = await session.browser.waitForTarget(
    (candidate) => candidate.url().startsWith(presenterBase()) && !known.includes(candidate),
    { timeout: WAIT_TIMEOUT_MS },
  );
  const page = await target.asPage();
  const presenter = { page, log: recordPage(page) };
  run.presenters.push(presenter);
  await waitForPresenter(page, (view) => view.connected, "init 수신");
  return presenter;
};

const pressP = async (run: Run) => {
  const known = presenterTargets();
  await run.deck.page.keyboard.press("KeyP");
  return waitForNewPresenter(run, known);
};

const openPresenterDirectly = async (run: Run, query: string) => {
  const page = await session.browser.newPage();
  const presenter = { page, log: recordPage(page) };
  run.presenters.push(presenter);
  await page.goto(`${presenterBase()}${query}`, { waitUntil: "load" });
  return presenter;
};

interface DeckState {
  active: boolean;
  current: string | null;
  shownSteps: string[];
  hash: string;
}

const deckState = (page: Page): Promise<DeckState> =>
  page.evaluate(() => {
    const current = document.querySelector("[data-podium-current]");
    const isShown = (element: Element) => element.checkVisibility({ visibilityProperty: true, opacityProperty: false });
    return {
      active: document.documentElement.hasAttribute("data-podium-active"),
      current: current?.id ?? null,
      shownSteps: current ? Array.from(current.querySelectorAll("[data-step]")).filter(isShown).map((element) => element.id) : [],
      hash: location.hash,
    };
  });

const waitForDeck = async (page: Page, expected: DeckState, label: string) => {
  const deadline = Date.now() + WAIT_TIMEOUT_MS;
  let state = await deckState(page);
  while (JSON.stringify(state) !== JSON.stringify(expected)) {
    assert.ok(Date.now() < deadline, `${label}: 발표 탭 상태 ${JSON.stringify(state)} != ${JSON.stringify(expected)}`);
    await new Promise((resolve) => setTimeout(resolve, POLL_MS));
    state = await deckState(page);
  }
};

const presenting = (current: string, shownSteps: string[], hash: string): DeckState => ({ active: true, current, shownSteps, hash });

interface DomNode {
  nodeType: number;
  nodeName: string;
  nodeValue: string;
  backendNodeId: number;
  attributes?: string[];
  children?: DomNode[];
  shadowRoots?: DomNode[];
}

const attributeOf = (node: DomNode, name: string) => {
  const attributes = node.attributes ?? [];
  for (let index = 0; index < attributes.length; index += 2) if (attributes[index] === name) return attributes[index + 1];
  return undefined;
};

const findNode = (node: DomNode, matches: (candidate: DomNode) => boolean): DomNode | undefined => {
  if (matches(node)) return node;
  for (const child of [...(node.shadowRoots ?? []), ...(node.children ?? [])]) {
    const found = findNode(child, matches);
    if (found) return found;
  }
  return undefined;
};

const TEXT_NODE = 3;
const textOf = (node: DomNode | undefined): string =>
  node === undefined ? "" : node.nodeType === TEXT_NODE ? node.nodeValue : (node.children ?? []).map(textOf).join("");

interface HudView {
  counter: string;
  toast: string;
  presenter: number | undefined;
  presenterLabel: string | undefined;
  next: number | undefined;
}

// The HUD lives in a closed shadow root, which only CDP with pierce:true can read (plan L19).
const readHud = async (page: Page): Promise<HudView | null> => {
  const client = await page.createCDPSession();
  try {
    const { root } = (await client.send("DOM.getDocument", { depth: -1, pierce: true })) as { root: DomNode };
    const host = findNode(root, (node) => attributeOf(node, "data-podium-hud") !== undefined);
    const shadow = host?.shadowRoots?.[0];
    if (!shadow) return null;
    const byRole = (role: string) => findNode(shadow, (node) => attributeOf(node, "data-role") === role);
    const presenter = byRole("presenter");
    return {
      counter: textOf(byRole("counter")),
      toast: textOf(byRole("toast")),
      presenter: presenter?.backendNodeId,
      presenterLabel: presenter ? attributeOf(presenter, "aria-label") : undefined,
      next: byRole("next")?.backendNodeId,
    };
  } finally {
    await client.detach();
  }
};

const waitForHud = async (page: Page, matches: (hud: HudView) => boolean, label: string) => {
  const deadline = Date.now() + WAIT_TIMEOUT_MS;
  let hud = await readHud(page);
  while (!(hud && matches(hud))) {
    assert.ok(Date.now() < deadline, `${label}: HUD 조건을 기다리다 시간이 지났다: ${JSON.stringify(hud)}`);
    await new Promise((resolve) => setTimeout(resolve, POLL_MS));
    hud = await readHud(page);
  }
  return hud;
};

const clickNode = async (page: Page, backendNodeId: number | undefined) => {
  assert.ok(backendNodeId, "버튼이 있어야 한다");
  const client: CDPSession = await page.createCDPSession();
  try {
    const { model } = (await client.send("DOM.getBoxModel", { backendNodeId })) as { model: { content: number[] } };
    const [x1, y1, , , x3, y3] = model.content as [number, number, number, number, number, number];
    await page.mouse.click((x1 + x3) / 2, (y1 + y3) / 2);
  } finally {
    await client.detach();
  }
};

const elapsedSeconds = (text: string) => {
  const match = ELAPSED_PATTERN.exec(text);
  assert.ok(match, `경과 시간 형식: ${JSON.stringify(text)}`);
  return Number(match[1] ?? 0) * 3600 + Number(match[2]) * 60 + Number(match[3]);
};

const press = (page: Page, key: KeyInput) => page.keyboard.press(key);

const snapshot = (page: Page) =>
  page.evaluate(() => ({ html: document.documentElement.outerHTML, scrollX: window.scrollX, scrollY: window.scrollY, href: location.href }));

test("실제 경로: tabs 권한 없이 P 키로 발표자 팝업 창이 열려 연결되고 번호, 제목, 단계, 노트, 다음 제목, 경과 시간을 보인다", { timeout: TEST_TIMEOUT_MS }, async () => {
  const manifest = JSON.parse(await readFile(path.join(outDir(), "manifest.json"), "utf8"));
  assert.deepEqual(manifest.permissions, ["activeTab", "scripting"], "권한을 늘리지 않고 연결해야 한다(D4 미확인 사항)");
  assert.equal(manifest.host_permissions, undefined);

  await withDeck(await syncDeck(), async (run) => {
    await present(run.deck, "start");
    assert.deepEqual(await popupWindows(), [], "시작만으로는 창을 열지 않는다");
    const { page } = await pressP(run);
    const view = await readPresenter(page);
    assert.equal(view.problem, null);
    assert.equal(view.position, STRINGS.position(1, 3));
    assert.equal(view.title, "첫 장");
    assert.equal(view.steps, STRINGS.steps(0, 2));
    assert.equal(view.notes, "첫 장 노트");
    assert.equal(view.notesShown, true);
    assert.equal(view.notesEmptyShown, false);
    assert.equal(view.next, "둘째 장");
    assert.ok(elapsedSeconds(view.elapsed) >= 0);
    assert.equal(view.ended, false);
    assert.equal(view.documentTitle, STRINGS.documentTitle(SYNC_TITLE));
    const popups = await popupWindows();
    assert.equal(popups.length, 1, "발표자 창은 팝업 창 하나다");
    // OS focus is unobservable while another app is frontmost, but Chrome's last-focused bookkeeping follows focused:true.
    const lastFocusedId = await session.worker.evaluate(async () => (await chrome.windows.getLastFocused()).id);
    assert.equal(lastFocusedId, popups[0]?.id, "첫 발표자 창은 focused:true로 만들어져 마지막 포커스 창이 된다");
    assert.ok(page.url().startsWith(`${presenterBase()}?tab=${run.deck.tabId}`), `발표자 창 URL: ${page.url()}`);
    await waitForDeck(run.deck.page, presenting("s1", [], "#1"), "P는 발표 상태를 바꾸지 않는다");
    const elapsedBefore = elapsedSeconds((await readPresenter(page)).elapsed);
    await new Promise((resolve) => setTimeout(resolve, 2_100));
    assert.ok(elapsedSeconds((await readPresenter(page)).elapsed) >= elapsedBefore + 1, "경과 시간이 흐른다");
    await present(run.deck, "stop");
  });
});

test("P는 처리하는 키다: preventDefault되고 작성자의 keydown 처리기에 전달되지 않으며, 발표 중이 아니면 가로채지 않는다", { timeout: TEST_TIMEOUT_MS }, async () => {
  await withDeck(await syncDeck({ name: "author-keys.html", extraBody: AUTHOR_KEYS_SCRIPT }), async (run) => {
    const { page: deckPage } = run.deck;
    const resetKeys = () =>
      deckPage.evaluate(() => {
        const scope = window as unknown as { seenKeys: KeyboardEvent[]; authorKeys: string[] };
        scope.seenKeys.length = 0;
        scope.authorKeys.length = 0;
      });
    const readKeys = () =>
      deckPage.evaluate(() => {
        const scope = window as unknown as { seenKeys: KeyboardEvent[]; authorKeys: string[] };
        const event = scope.seenKeys.at(-1);
        return { key: event?.code, prevented: event?.defaultPrevented, authorKeys: [...scope.authorKeys] };
      });
    await present(run.deck, "start");
    await resetKeys();
    const known = presenterTargets();
    await press(deckPage, "KeyP");
    await waitForNewPresenter(run, known);
    assert.deepEqual(await readKeys(), { key: "KeyP", prevented: true, authorKeys: [] }, "P는 막히고 작성자 처리기는 받지 않는다");
    await deckPage.bringToFront();
    await resetKeys();
    await press(deckPage, "KeyP");
    assert.deepEqual(await readKeys(), { key: "KeyP", prevented: true, authorKeys: [] }, "창이 열려 있을 때의 P도 막힌다");
    await waitForDeck(deckPage, presenting("s1", [], "#1"), "P는 이동하지 않는다");
    await present(run.deck, "stop");
    await resetKeys();
    await press(deckPage, "KeyP");
    const afterStop = await readKeys();
    assert.equal(afterStop.prevented, false, "발표가 끝나면 P를 막지 않는다");
    assert.ok(afterStop.authorKeys.length > 0, "발표가 끝나면 작성자 처리기가 P를 받는다");
    assert.equal((await popupWindows()).length, 1, "발표 중이 아닐 때의 P는 창을 열지 않는다");
  });
});

test("양방향 동기화: 발표자 창의 키와 버튼이 발표 탭을 움직이고, 발표 탭의 키와 HUD가 발표자 창을 바꾼다", { timeout: TEST_TIMEOUT_MS }, async () => {
  await withDeck(await syncDeck(), async (run) => {
    const { page: deckPage } = run.deck;
    await present(run.deck, "start");
    const { page } = await pressP(run);

    await press(page, "ArrowRight");
    await waitForDeck(deckPage, presenting("s1", ["s1a"], "#1"), "발표자 →");
    await waitForPresenter(page, (view) => view.steps === STRINGS.steps(1, 2), "발표자 → 뒤 단계");
    await press(page, "Space");
    await press(page, "PageDown");
    await waitForDeck(deckPage, presenting("s2", [], "#2"), "발표자 Space PageDown");
    let view = await waitForPresenter(page, (current) => current.position === STRINGS.position(2, 3), "둘째 장");
    assert.equal(view.title, "둘째 장");
    assert.equal(view.steps, STRINGS.noSteps);
    assert.equal(view.notes, "둘째 노트 첫 줄\n    둘째 줄");
    assert.equal(view.next, "셋째 장", "data-skip 슬라이드는 다음 제목에 나오지 않는다");
    assert.equal((await readHud(deckPage))?.counter, HUD_STRINGS.counter(2, 3), "HUD 번호도 바뀐다");

    await press(page, "End");
    await waitForDeck(deckPage, presenting("s3", ["s3a"], "#3"), "발표자 End");
    await press(page, "ArrowLeft");
    await waitForDeck(deckPage, presenting("s3", [], "#3"), "발표자 ←");
    await press(page, "Home");
    await waitForDeck(deckPage, presenting("s1", [], "#1"), "발표자 Home");
    await press(page, "ArrowUp");
    await waitForDeck(deckPage, presenting("s1", [], "#1"), "처음에서 이전은 변화 없음(I4)");

    await page.click("#next");
    await waitForDeck(deckPage, presenting("s1", ["s1a"], "#1"), "발표자 다음 버튼");
    await page.click("#previous");
    await waitForDeck(deckPage, presenting("s1", [], "#1"), "발표자 이전 버튼");
    await press(page, "Escape");
    await press(page, "KeyF");
    await press(page, "KeyP");
    await waitForDeck(deckPage, presenting("s1", [], "#1"), "발표자 창의 Esc, F, P는 발표 탭에 전달하지 않는다");
    assert.equal((await popupWindows()).length, 1);

    await deckPage.bringToFront();
    await press(deckPage, "End");
    view = await waitForPresenter(page, (current) => current.position === STRINGS.position(3, 3), "발표 탭 End");
    assert.equal(view.steps, STRINGS.steps(1, 1));
    assert.equal(view.next, STRINGS.lastSlide);
    await press(deckPage, "Home");
    await waitForPresenter(page, (current) => current.position === STRINGS.position(1, 1 + 2) && current.steps === STRINGS.steps(0, 2), "발표 탭 Home");
    const hud = await waitForHud(deckPage, (current) => current.next !== undefined, "HUD");
    await clickNode(deckPage, hud.next);
    await waitForPresenter(page, (current) => current.steps === STRINGS.steps(1, 2), "HUD 다음 버튼");

    // goto is part of the port protocol (design 4.2); the test speaks it through a second port of its own.
    await page.evaluate(
      async (tabId: number, name: string) => {
        const port = chrome.tabs.connect(tabId, { name });
        await new Promise((resolve) => port.onMessage.addListener(resolve));
        port.postMessage({ type: "nav", op: "goto", index: "2" });
        port.postMessage({ type: "nav", op: "jump" });
        port.postMessage({ type: "unknown" });
        port.postMessage({ type: "nav", op: "goto", index: 2 });
        await new Promise((resolve) => setTimeout(resolve, 300));
        port.disconnect();
      },
      run.deck.tabId,
      PORT_NAME,
    );
    await waitForDeck(deckPage, presenting("s3", [], "#3"), "goto 2만 반영되고 잘못된 nav는 무시");
    await waitForPresenter(page, (current) => current.position === STRINGS.position(3, 3), "다른 포트의 이동도 방송된다");
    await present(run.deck, "stop");
  });
});

test("P를 다시 누르면 창을 늘리지 않고 기존 발표자 창이 자기 창에 포커스를 요청하며, HUD의 발표자 창 버튼도 같은 일을 한다", { timeout: TEST_TIMEOUT_MS }, async () => {
  await withDeck(await syncDeck(), async (run) => {
    const { page: deckPage } = run.deck;
    await present(run.deck, "start");
    const hud = await waitForHud(deckPage, (current) => current.presenter !== undefined, "HUD 발표자 창 버튼");
    assert.equal(hud.presenterLabel, HUD_STRINGS.presenter);
    const known = presenterTargets();
    await clickNode(deckPage, hud.presenter);
    const { page } = await waitForNewPresenter(run, known);
    await waitForDeck(deckPage, presenting("s1", [], "#1"), "버튼은 이동하지 않는다");
    const [popup] = await popupWindows();
    assert.ok(popup?.id !== undefined);

    // OS focus is unobservable while another app is frontmost (windows.update reports focused:false), so the test
    // records the presenter's focus request in its own world instead; the visible effect is a human check.
    await page.evaluate(() => {
      const scope = window as unknown as { focusRequests: unknown[] };
      scope.focusRequests = [];
      const update = chrome.windows.update.bind(chrome.windows);
      chrome.windows.update = ((windowId: number, info: chrome.windows.UpdateInfo) => {
        scope.focusRequests.push({ windowId, info });
        return update(windowId, info);
      }) as typeof chrome.windows.update;
    });
    const focusRequests = () => page.evaluate(() => (window as unknown as { focusRequests: unknown[] }).focusRequests);
    await deckPage.bringToFront();
    await press(deckPage, "KeyP");
    const deadline = Date.now() + WAIT_TIMEOUT_MS;
    while ((await focusRequests()).length === 0) {
      assert.ok(Date.now() < deadline, "두 번째 P는 기존 발표자 창에 focus를 보낸다");
      await new Promise((resolve) => setTimeout(resolve, POLL_MS));
    }
    assert.deepEqual(await focusRequests(), [{ windowId: popup.id, info: { focused: true } }], "발표자 창이 자기 창에 포커스를 요청한다");
    const fresh = await readHud(deckPage);
    await clickNode(deckPage, fresh?.presenter);
    await press(deckPage, "KeyP");
    await new Promise((resolve) => setTimeout(resolve, 500));
    assert.deepEqual((await popupWindows()).map((window) => window.id), [popup.id], "P와 버튼을 다시 눌러도 창이 늘지 않는다");
    assert.equal(presenterTargets().length, 1);
    await present(run.deck, "stop");
  });
});

test("발표자 창을 닫고 다시 열어도 경과 시간이 발표 시작부터 이어진다", { timeout: TEST_TIMEOUT_MS }, async () => {
  await withDeck(await syncDeck(), async (run) => {
    const startedAt = Date.now();
    await present(run.deck, "start");
    await new Promise((resolve) => setTimeout(resolve, 2_200));
    const first = await pressP(run);
    const firstSeconds = elapsedSeconds((await readPresenter(first.page)).elapsed);
    assert.ok(firstSeconds >= 2, `처음 연 창의 경과 시간: ${firstSeconds}`);
    await first.page.close();
    await new Promise((resolve) => setTimeout(resolve, 1_200));
    await run.deck.page.bringToFront();
    const second = await pressP(run);
    const secondSeconds = elapsedSeconds((await readPresenter(second.page)).elapsed);
    const lowerBound = Math.floor((Date.now() - startedAt) / 1000) - 2;
    assert.ok(secondSeconds >= firstSeconds + 1, `다시 연 창은 이어서 센다: ${firstSeconds} → ${secondSeconds}`);
    assert.ok(secondSeconds >= lowerBound, `다시 연 창의 경과 시간 ${secondSeconds} >= ${lowerBound}`);
    assert.equal((await popupWindows()).length, 1);
    await present(run.deck, "stop");
  });
});

test("Esc로 발표를 끝내면 발표자 창이 종료 안내를 보이고 이동을 막으며, 발표 탭은 시작 전과 같다(I2)", { timeout: TEST_TIMEOUT_MS }, async () => {
  await withDeck(await syncDeck(), async (run) => {
    const { page: deckPage } = run.deck;
    await deckPage.evaluate(() => window.scrollTo({ left: 0, top: 900, behavior: "instant" }));
    const before = await snapshot(deckPage);
    await present(run.deck, "start");
    const { page } = await pressP(run);
    await press(page, "ArrowRight");
    await waitForDeck(deckPage, presenting("s1", ["s1a"], "#1"), "이동");
    await deckPage.bringToFront();
    await press(deckPage, "Escape");
    const view = await waitForPresenter(page, (current) => current.ended, "종료 안내");
    assert.equal(view.previousDisabled, true);
    assert.equal(view.nextDisabled, true);
    assert.equal(view.problem, null, "발표 중에 연결됐던 창은 원인 안내가 아니라 종료 안내를 보인다");
    assert.deepEqual(await snapshot(deckPage), before, "종료 뒤 outerHTML, 스크롤, URL이 시작 전과 같다");
    await press(page, "ArrowRight");
    await page.click("#next").catch(() => undefined);
    await new Promise((resolve) => setTimeout(resolve, 300));
    assert.equal((await deckState(deckPage)).active, false, "종료 뒤 발표자 창의 키는 발표를 다시 시작하지 않는다");
    assert.deepEqual(await snapshot(deckPage), before);
  });
});

test("발표 탭을 닫으면(pagehide) 발표자 창이 종료 안내를 보인다", { timeout: TEST_TIMEOUT_MS }, async () => {
  await withDeck(await syncDeck(), async (run) => {
    await present(run.deck, "start");
    const { page } = await pressP(run);
    await run.deck.page.close();
    const view = await waitForPresenter(page, (current) => current.ended, "탭을 닫은 뒤 종료 안내");
    assert.equal(view.nextDisabled, true);
  });
});

test("notes: HTML이 든 노트는 글자 그대로 pre-wrap으로 보이고, 1만 자 노트와 노트 없는 슬라이드, 마지막 슬라이드의 다음 제목을 처리한다", { timeout: TEST_TIMEOUT_MS }, async () => {
  await withDeck(fixtureUrl("notes-html.html"), async (run) => {
    await present(run.deck, "start");
    const { page } = await pressP(run);
    let view = await readPresenter(page);
    assert.equal(view.notes, "<b>굵게</b> & <img src=x onerror=alert(1)>\n첫 문단둘째 <i>문단</i>");
    assert.equal(view.notesElementCount, 0, "노트를 HTML로 해석하지 않는다");
    assert.equal(view.images, 0, "노트의 img가 만들어지지 않는다");
    assert.equal(view.notesWhiteSpace, "pre-wrap");
    assert.equal(view.title, "노트에 HTML이 들어간 경우");
    assert.equal(view.steps, STRINGS.noSteps);
    await press(page, "ArrowRight");
    view = await waitForPresenter(page, (current) => current.position === STRINGS.position(2, 3), "둘째");
    assert.equal(view.notes, "남는 노트\n후손 노트도 문서 순서대로");
    await press(page, "ArrowRight");
    view = await waitForPresenter(page, (current) => current.position === STRINGS.position(3, 3), "노트 없음");
    assert.equal(view.notes, "");
    assert.equal(view.notesShown, false);
    assert.equal(view.notesEmptyShown, true, "노트가 없다는 안내를 보인다");
    assert.equal(view.next, STRINGS.lastSlide, "마지막 슬라이드의 다음 제목");
    await present(run.deck, "stop");
  });

  await withDeck(fixtureUrl("notes-long.html"), async (run) => {
    await present(run.deck, "start");
    const { page } = await pressP(run);
    const view = await readPresenter(page);
    assert.equal(view.notes.length, 10_000);
    assert.ok(view.notes.startsWith("가나다라마바사아자차"));
    assert.equal(view.next, STRINGS.lastSlide, "한 장짜리 덱은 첫 장이 마지막이다");
    const scrollable = await page.$eval("#notes", (notes) => notes.scrollHeight > notes.clientHeight);
    assert.equal(scrollable, true, "긴 노트는 노트 영역 안에서 스크롤된다");
    const layout = await page.evaluate(() => {
      const box = document.getElementById("next")!.getBoundingClientRect();
      return { bottom: box.bottom, viewHeight: window.innerHeight };
    });
    assert.ok(layout.bottom <= layout.viewHeight, `긴 노트가 이동 버튼을 화면 밖으로 밀지 않는다: ${JSON.stringify(layout)}`);
    await present(run.deck, "stop");
  });
});

test("tab 파라미터가 없거나 숫자가 아니거나, 발표 중이 아닌 탭이면 원인을 알려 준다", { timeout: TEST_TIMEOUT_MS }, async () => {
  await withDeck(await syncDeck(), async (run) => {
    const cases: Array<[string, string]> = [
      ["", STRINGS.problemNoTab],
      ["?tab=", STRINGS.problemNoTab],
      ["?tab=abc", STRINGS.problemNoTab],
      ["?tab=1.5", STRINGS.problemNoTab],
      ["?tab=-3", STRINGS.problemNoTab],
      [`?tab=${run.deck.tabId}`, STRINGS.problemNotPresenting],
      ["?tab=987654321", STRINGS.problemNotPresenting],
    ];
    for (const [query, message] of cases) {
      const { page } = await openPresenterDirectly(run, query);
      const view = await waitForPresenter(page, (current) => current.problem !== null, `원인 안내 ${query}`);
      assert.equal(view.problem, message, `${query || "(없음)"}`);
      assert.equal(view.connected, false);
      await page.close();
    }
    await present(run.deck, "start");
    await present(run.deck, "stop");
    const { page } = await openPresenterDirectly(run, `?tab=${run.deck.tabId}`);
    const view = await waitForPresenter(page, (current) => current.problem !== null, "주입됐지만 발표 중이 아닌 탭");
    assert.equal(view.problem, STRINGS.problemNotPresenting);
  });
});

test("발표자 페이지는 처음 로드부터 외부 요청과 콘솔 오류가 없고, 인라인 스크립트와 인라인 이벤트 핸들러가 없다", { timeout: TEST_TIMEOUT_MS }, async () => {
  const html = await readFile(path.join(outDir(), PRESENTER_PAGE), "utf8");
  assert.doesNotMatch(html, /<script(?![^>]*\bsrc=)[^>]*>/i, "인라인 스크립트가 없다");
  assert.doesNotMatch(html, /\son[a-z]+\s*=/i, "인라인 이벤트 핸들러가 없다");
  assert.doesNotMatch(html, /https?:\/\//i, "외부 주소가 없다");
  await withDeck(await syncDeck(), async (run) => {
    await present(run.deck, "start");
    const { page, log } = await openPresenterDirectly(run, `?tab=${run.deck.tabId}`);
    await waitForPresenter(page, (view) => view.connected, "직접 연 발표자 창");
    await press(page, "ArrowRight");
    await waitForDeck(run.deck.page, presenting("s1", ["s1a"], "#1"), "직접 연 창에서 이동");
    assert.ok(log.requests.length > 0, "요청 기록이 동작한다");
    assert.ok(log.requests.every((url) => url.startsWith(`chrome-extension://${session.extensionId}/`)), JSON.stringify(log.requests));
    await present(run.deck, "stop");
    await waitForPresenter(page, (view) => view.ended, "stop 명령으로 끝내도 종료 안내");
  });
});

test("확장 컨텍스트가 무효가 되면 P 키는 HUD에 새로고침 안내를 띄우고 발표를 끝내 원복한다", { timeout: TEST_TIMEOUT_MS }, async () => {
  const isolated = await launchBrowser();
  try {
    const page = await isolated.browser.newPage();
    await page.goto(await syncDeck(), { waitUntil: "load" });
    const tabId = await activate(page, isolated.extension);
    const before = await snapshot(page);
    const response = (await injectAndSend(isolated.worker, tabId, PRESENT_FILES, { type: "podium/present", action: "start" })) as PresentResponse;
    assert.equal(response.ok, true);
    await isolated.browser.uninstallExtension(isolated.extensionId);
    await page.bringToFront();
    await press(page, "KeyP");
    await waitForHud(page, (hud) => hud.toast === HUD_STRINGS.reloadNotice, "새로고침 안내");
    const deadline = Date.now() + WAIT_TIMEOUT_MS;
    while ((await deckState(page)).active) {
      assert.ok(Date.now() < deadline, "안내 뒤 발표가 끝나야 한다");
      await new Promise((resolve) => setTimeout(resolve, POLL_MS));
    }
    assert.deepEqual(await snapshot(page), before, "종료 뒤 시작 전과 같다(I2)");
  } finally {
    await isolated.browser.close();
  }
});
