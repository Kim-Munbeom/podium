import { after, before, test } from "node:test";
import assert from "node:assert/strict";
import { writeFile } from "node:fs/promises";
import path from "node:path";
import { pathToFileURL } from "node:url";
import type { CDPSession, KeyInput, Page } from "puppeteer";
import { STRINGS } from "../../src/content/present/strings.ts";
import { activate, injectAndSend, launchBrowser, makeTempDir, removeTempDir, repoRoot } from "./helpers/index.ts";
import type { ExtensionSession } from "./helpers/index.ts";

const TEST_TIMEOUT_MS = 180_000;
const WAIT_TIMEOUT_MS = 10_000;
const PRESENT_FILES = ["content/present/present.js"];
const FIXTURE_DIR = path.join(repoRoot, "tests", "fixtures", "decks");
const DEMO_DECK = path.join(repoRoot, "examples", "demo-deck.html");
const CHECK_FULLSCREEN = process.env.PODIUM_E2E_FULLSCREEN === "1";
const START_TIME_LIMIT_MS = 1_000;
const HUD_IDLE_MS = 2_000;
const RATIO_TOLERANCE_PX = 1;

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


const fixtureUrl = (name: string) => pathToFileURL(path.join(FIXTURE_DIR, name)).href;

const slideSnippet = (canvasWidth: number) => `<style>
  html, body { margin: 0; background: #f3f4f6; }
  section.slide { box-sizing: border-box; width: ${canvasWidth}px; height: 1080px; overflow: hidden; position: relative;
    margin: 0 auto 24px; padding: 80px; background: #fff; font: 40px/1.5 system-ui, sans-serif; }
  section.slide aside.notes { display: none; }
</style>`;

const writeDeck = async (name: string, { head = slideSnippet(1920), bodyAttributes = "", body }: { head?: string; bodyAttributes?: string; body: string }) => {
  const filePath = path.join(tempDir, name);
  await writeFile(filePath, `<!doctype html><html lang="ko"><head><meta charset="utf-8"><title>${name}</title>${head}</head><body ${bodyAttributes}>${body}</body></html>`);
  return pathToFileURL(filePath).href;
};

const NAV_BODY = `
  <section class="slide" id="s1"><h1>첫 장</h1><p data-step id="s1a">가</p><p data-step id="s1b">나</p></section>
  <section class="slide" id="s2"><h1>둘째 장</h1></section>
  <section class="slide" id="draft" data-skip><h1>초안</h1></section>
  <section class="slide" id="s3"><h1>셋째 장</h1><p data-step id="s3a">다</p></section>
  <p id="outside">슬라이드 밖 문단</p>`;

const navDeck = () => writeDeck("nav.html", { body: NAV_BODY });

const KEYS_BODY = `
  <section class="slide" id="k1">
    <h1>입력 요소</h1>
    <input id="probe-input"><textarea id="probe-textarea"></textarea>
    <select id="probe-select"><option>가</option><option>나</option></select>
    <div id="probe-editable" contenteditable="true">편집</div>
    <p data-step id="k1a">단계</p>
  </section>
  <section class="slide" id="k2"><h1>둘째</h1></section>
  <section class="slide" id="k3"><h1>셋째</h1></section>
  <script>
    window.seenKeys = [];
    window.authorKeys = [];
    window.addEventListener("keydown", (event) => window.seenKeys.push(event), true);
    document.addEventListener("keydown", (event) => window.authorKeys.push("document:" + event.key));
    window.addEventListener("keydown", (event) => window.authorKeys.push("window:" + event.key));
    document.body.addEventListener("keydown", (event) => window.authorKeys.push("body:" + event.key));
  </script>`;


interface DeckPage {
  page: Page;
  tabId: number;
  requests: string[];
  pageErrors: string[];
}

// I1: the presentation may only touch the deck file itself, the extension, and in-memory URLs.
const isAllowedRequest = (url: string) =>
  url.startsWith("file:") || url.startsWith(`chrome-extension://${session.extensionId}/`) || url.startsWith("data:") || url.startsWith("blob:");

const openDeck = async (url: string): Promise<DeckPage> => {
  const page = await session.browser.newPage();
  const requests: string[] = [];
  const pageErrors: string[] = [];
  page.on("request", (request) => requests.push(request.url()));
  page.on("pageerror", (error) => pageErrors.push(String(error)));
  await page.goto(url, { waitUntil: "load" });
  const tabId = await activate(page, session.extension);
  return { page, tabId, requests, pageErrors };
};

const withDeck = async (url: string, run: (deck: DeckPage) => Promise<void>) => {
  const deck = await openDeck(url);
  try {
    await run(deck);
    assert.deepEqual(deck.pageErrors, [], "페이지에서 처리되지 않은 예외가 없어야 한다");
    assert.deepEqual(deck.requests.filter((url) => !isAllowedRequest(url)), [], "외부로 요청이 나가면 안 된다(I1)");
    assert.deepEqual(session.workerErrors, [], "서비스 워커 오류가 없어야 한다");
  } finally {
    await deck.page.close();
  }
};

type PresentAction = "start" | "stop" | "toggle";
interface PresentResponse {
  ok: boolean;
  active?: boolean;
  total?: number;
  warnings?: { code: string; message: string }[];
  reason?: string;
}

const present = (deck: DeckPage, action: PresentAction) =>
  injectAndSend(session.worker, deck.tabId, PRESENT_FILES, { type: "podium/present", action }) as Promise<PresentResponse>;

const startOk = async (deck: DeckPage) => {
  const response = await present(deck, "start");
  assert.equal(response.ok, true, `시작 응답: ${JSON.stringify(response)}`);
  assert.equal(response.active, true);
  return response;
};

const stopOk = async (deck: DeckPage) => {
  const response = await present(deck, "stop");
  assert.equal(response.ok, true, `종료 응답: ${JSON.stringify(response)}`);
  assert.equal(response.active, false);
  return response;
};

const press = async (page: Page, key: KeyInput, modifier?: KeyInput) => {
  if (modifier) await page.keyboard.down(modifier);
  await page.keyboard.press(key);
  if (modifier) await page.keyboard.up(modifier);
};


interface Snapshot {
  html: string;
  scrollX: number;
  scrollY: number;
  href: string;
}

const snapshot = (page: Page): Promise<Snapshot> =>
  page.evaluate(() => ({ html: document.documentElement.outerHTML, scrollX: window.scrollX, scrollY: window.scrollY, href: location.href }));

interface PresentState {
  active: boolean;
  current: string | null;
  number: string | null;
  hash: string;
  shownSteps: string[];
  visibleSlides: string[];
}

const stateOf = (page: Page): Promise<PresentState> =>
  page.evaluate(() => {
    const current = document.querySelector("[data-podium-current]");
    const isShown = (element: Element) => element.checkVisibility({ visibilityProperty: true, opacityProperty: false });
    return {
      active: document.documentElement.hasAttribute("data-podium-active"),
      current: current?.id ?? null,
      number: current?.getAttribute("data-podium-slide") ?? null,
      hash: location.hash,
      shownSteps: current ? Array.from(current.querySelectorAll("[data-step]")).filter(isShown).map((element) => element.id) : [],
      visibleSlides: Array.from(document.querySelectorAll("section.slide")).filter(isShown).map((element) => element.id),
    };
  });

const expectState = async (page: Page, current: string, shownSteps: string[], hash: string, label: string) => {
  const state = await stateOf(page);
  assert.equal(state.active, true, `${label}: 발표 중`);
  assert.equal(state.current, current, `${label}: 현재 슬라이드`);
  assert.deepEqual(state.shownSteps, shownSteps, `${label}: 보이는 단계`);
  assert.equal(state.hash, hash, `${label}: 해시`);
  assert.deepEqual(state.visibleSlides, [current], `${label}: 현재 슬라이드만 보인다`);
};

interface Box {
  left: number;
  top: number;
  width: number;
  height: number;
  viewWidth: number;
  viewHeight: number;
}

const currentBox = (page: Page): Promise<Box> =>
  page.evaluate(() => {
    const rect = document.querySelector("[data-podium-current]")!.getBoundingClientRect();
    return { left: rect.left, top: rect.top, width: rect.width, height: rect.height, viewWidth: window.innerWidth, viewHeight: window.innerHeight };
  });

// The fitted, centred box the runtime promises: s = min(innerWidth/W, innerHeight/H).
const assertFitted = (box: Box, canvasWidth: number, canvasHeight: number, label: string) => {
  const scale = Math.min(box.viewWidth / canvasWidth, box.viewHeight / canvasHeight);
  const near = (actual: number, expected: number) => Math.abs(actual - expected) <= RATIO_TOLERANCE_PX;
  const detail = `${label}: ${JSON.stringify(box)}`;
  assert.ok(near(box.width, canvasWidth * scale), `폭 ${detail}`);
  assert.ok(near(box.height, canvasHeight * scale), `높이 ${detail}`);
  assert.ok(near(box.width, (box.height * canvasWidth) / canvasHeight), `비율(I7) ${detail}`);
  assert.ok(near(box.left, (box.viewWidth - canvasWidth * scale) / 2), `가로 중앙 ${detail}`);
  assert.ok(near(box.top, (box.viewHeight - canvasHeight * scale) / 2), `세로 중앙 ${detail}`);
};


interface DomNode {
  nodeType: number;
  nodeName: string;
  nodeValue: string;
  backendNodeId: number;
  attributes?: string[];
  children?: DomNode[];
  shadowRoots?: DomNode[];
  shadowRootType?: string;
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
  shadowRootType: string | undefined;
  isLastChildOfHtml: boolean;
  counter: string;
  hint: string;
  toast: string;
  idle: boolean;
  prev: number | undefined;
  next: number | undefined;
}

// A closed shadow root is invisible to page scripts, so the test reads it through CDP with pierce:true.
const readHud = async (page: Page): Promise<HudView | null> => {
  const client = await page.createCDPSession();
  try {
    const { root } = (await client.send("DOM.getDocument", { depth: -1, pierce: true })) as { root: DomNode };
    const html = findNode(root, (node) => node.nodeName === "HTML");
    const host = html && findNode(html, (node) => attributeOf(node, "data-podium-hud") !== undefined);
    if (!html || !host) return null;
    const shadow = host.shadowRoots?.[0];
    const byRole = (role: string) => (shadow ? findNode(shadow, (node) => attributeOf(node, "data-role") === role) : undefined);
    const elementChildren = (html.children ?? []).filter((child) => child.nodeType === 1);
    return {
      shadowRootType: shadow?.shadowRootType,
      isLastChildOfHtml: elementChildren.at(-1)?.backendNodeId === host.backendNodeId,
      counter: textOf(byRole("counter")),
      hint: textOf(byRole("hint")),
      toast: textOf(byRole("toast")),
      idle: attributeOf(byRole("panel") ?? ({} as DomNode), "data-idle") !== undefined,
      prev: byRole("prev")?.backendNodeId,
      next: byRole("next")?.backendNodeId,
    };
  } finally {
    await client.detach();
  }
};

const requireHud = async (page: Page) => {
  const hud = await readHud(page);
  assert.ok(hud, "HUD가 있어야 한다");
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

const waitForHud = async (page: Page, matches: (hud: HudView) => boolean, timeoutMs = WAIT_TIMEOUT_MS) => {
  const deadline = Date.now() + timeoutMs;
  let hud = await readHud(page);
  while (!(hud && matches(hud))) {
    assert.ok(Date.now() < deadline, `HUD 조건을 기다리다 시간이 지났다: ${JSON.stringify(hud)}`);
    await new Promise((resolve) => setTimeout(resolve, 100));
    hud = await readHud(page);
  }
  return hud;
};

const LISTENER_TYPES = ["keydown", "resize", "pagehide"] as const;

// DOMDebugger reports only listeners of the world the object was evaluated in, so count in the extension's isolated world.
const windowListenerCounts = async (page: Page) => {
  const client = await page.createCDPSession();
  try {
    const contexts: { id: number; origin: string }[] = [];
    client.on("Runtime.executionContextCreated", (event: { context: { id: number; origin: string } }) => contexts.push(event.context));
    await client.send("Runtime.enable");
    const isolated = contexts.find((context) => context.origin === `chrome-extension://${session.extensionId}`);
    assert.ok(isolated, `확장의 격리 세계가 있어야 한다: ${JSON.stringify(contexts)}`);
    const { result } = (await client.send("Runtime.evaluate", { expression: "window", contextId: isolated.id })) as {
      result: { objectId: string };
    };
    const { listeners } = (await client.send("DOMDebugger.getEventListeners", { objectId: result.objectId })) as {
      listeners: { type: string }[];
    };
    return Object.fromEntries(LISTENER_TYPES.map((type) => [type, listeners.filter((listener) => listener.type === type).length]));
  } finally {
    await client.detach();
  }
};


interface RestoreCase {
  url: () => Promise<string>;
  total: number;
  hash: string;
  warnings?: string[];
}

const fixtureCase = (name: string, total: number, hash: string, warnings?: string[]): RestoreCase => ({
  url: () => Promise.resolve(fixtureUrl(name)),
  total,
  hash,
  warnings,
});

const RESTORE_CASES: RestoreCase[] = [
  fixtureCase("minimal.html", 2, ""),
  fixtureCase("full.html", 5, "#abc"),
  fixtureCase("nested.html", 2, "#2", ["nested-slide", "nested-slide"]),
  fixtureCase("skip.html", 3, ""),
  fixtureCase("steps.html", 6, "#999"),
  fixtureCase("embedded-media.html", 3, ""),
  fixtureCase("notes-html.html", 3, ""),
  fixtureCase("aspect-21-9.html", 1, "#0"),
  fixtureCase("large-200.html", 200, "#150"),
  { url: () => Promise.resolve(pathToFileURL(DEMO_DECK).href), total: 9, hash: "" },
  { url: navDeck, total: 3, hash: "#3" },
];

test("I2: 여러 덱에서 시작·이동·종료 뒤 outerHTML, 스크롤, URL이 시작 전과 같다", { timeout: TEST_TIMEOUT_MS }, async () => {
  for (const { url, total, hash, warnings = [] } of RESTORE_CASES) {
    const href = (await url()) + hash;
    await withDeck(href, async (deck) => {
      await deck.page.evaluate(() => window.scrollTo({ left: 300, top: 1500, behavior: "instant" }));
      const before = await snapshot(deck.page);
      const response = await startOk(deck);
      assert.equal(response.total, total, `${href}: 발표 슬라이드 수`);
      assert.deepEqual(response.warnings?.map((warning) => warning.code), warnings, `${href}: 경고`);
      await press(deck.page, "ArrowRight");
      await press(deck.page, "End");
      await press(deck.page, "ArrowLeft");
      await stopOk(deck);
      assert.deepEqual(await snapshot(deck.page), before, `${href}: 원복`);
      assert.equal(await readHud(deck.page), null, `${href}: HUD 제거`);
    });
  }
});

test("시작 응답은 파서 경고를 그대로 싣고, toggle은 시작과 종료를 오간다", { timeout: TEST_TIMEOUT_MS }, async () => {
  await withDeck(fixtureUrl("invalid-values.html"), async (deck) => {
    const before = await snapshot(deck.page);
    const started = await present(deck, "toggle");
    assert.equal(started.ok, true);
    assert.equal(started.active, true);
    assert.equal(started.total, 2);
    assert.deepEqual(
      started.warnings?.map((warning) => warning.code),
      ["invalid-aspect", "invalid-transition", "invalid-transition", "invalid-step", "invalid-step", "invalid-step", "invalid-step"],
    );
    assert.ok(started.warnings?.every((warning) => warning.message.length > 0));
    const stopped = await present(deck, "toggle");
    assert.equal(stopped.ok, true);
    assert.equal(stopped.active, false);
    assert.deepEqual(await snapshot(deck.page), before);
    assert.deepEqual(await stopOk(deck), { ok: true, active: false, total: 0, warnings: [] }, "발표 중이 아닐 때 stop은 변화 없음");
    assert.deepEqual(await snapshot(deck.page), before);
  });
});

test("슬라이드 0장이나 모두 data-skip이면 문서를 바꾸지 않고 reason만 응답한다", { timeout: TEST_TIMEOUT_MS }, async () => {
  for (const [name, reason] of [["empty.html", "no-slides"], ["all-skipped.html", "all-skipped"]] as const) {
    await withDeck(fixtureUrl(name), async (deck) => {
      const before = await snapshot(deck.page);
      assert.deepEqual(await present(deck, "start"), { ok: false, reason });
      assert.deepEqual(await present(deck, "toggle"), { ok: false, reason });
      assert.deepEqual(await snapshot(deck.page), before, `${name}: 문서 그대로`);
      assert.equal(await readHud(deck.page), null);
      await press(deck.page, "ArrowRight");
      assert.deepEqual(await snapshot(deck.page), before);
    });
  }
});

test("data-podium-active 잔여물이 있으면 context-invalid로 응답하고 복원하지 않는다", { timeout: TEST_TIMEOUT_MS }, async () => {
  await withDeck(await navDeck(), async (deck) => {
    await deck.page.evaluate(() => document.documentElement.setAttribute("data-podium-active", ""));
    const before = await snapshot(deck.page);
    assert.deepEqual(await present(deck, "start"), { ok: false, reason: "context-invalid" });
    assert.deepEqual(await present(deck, "stop"), { ok: false, reason: "context-invalid" });
    assert.deepEqual(await snapshot(deck.page), before);
    assert.equal(await readHud(deck.page), null);
  });
});

test("멱등 시작: 다시 주입하고 시작해도 상태와 문서가 그대로이며 키 한 번에 한 번만 움직인다", { timeout: TEST_TIMEOUT_MS }, async () => {
  await withDeck(await navDeck(), async (deck) => {
    const first = await startOk(deck);
    await press(deck.page, "ArrowRight");
    await expectState(deck.page, "s1", ["s1a"], "#1", "한 단계 진행");
    const during = await snapshot(deck.page);
    const again = await startOk(deck);
    assert.deepEqual(again, first);
    assert.deepEqual(await snapshot(deck.page), during, "두 번째 시작은 문서를 바꾸지 않는다");
    const counts = await deck.page.evaluate(() => ({
      styles: document.querySelectorAll("style[data-podium-style]").length,
      huds: document.querySelectorAll("[data-podium-hud]").length,
    }));
    assert.deepEqual(counts, { styles: 1, huds: 1 });
    await press(deck.page, "ArrowRight");
    await expectState(deck.page, "s1", ["s1a", "s1b"], "#1", "중복 주입 뒤에도 키 한 번에 한 단계");
    await stopOk(deck);
  });
});

test("모든 이동 키: 단계 우선 진행, 이전 슬라이드는 모든 단계가 보이는 상태, 경계에서 정지, 해시와 HUD 번호 갱신", { timeout: TEST_TIMEOUT_MS }, async () => {
  await withDeck(await navDeck(), async (deck) => {
    const { page } = deck;
    const response = await startOk(deck);
    assert.equal(response.total, 3);
    await expectState(page, "s1", [], "#1", "시작");
    assert.equal((await requireHud(page)).counter, "1 / 3");
    assert.equal(await page.$eval("#outside", (element) => element.checkVisibility()), false, "슬라이드 밖 요소는 숨긴다");

    const steps: Array<[KeyInput, KeyInput | undefined, string, string[], string]> = [
      ["ArrowLeft", undefined, "s1", [], "#1"],
      ["PageUp", undefined, "s1", [], "#1"],
      ["Space", "Shift", "s1", [], "#1"],
      ["ArrowRight", undefined, "s1", ["s1a"], "#1"],
      ["ArrowDown", undefined, "s1", ["s1a", "s1b"], "#1"],
      ["Space", undefined, "s2", [], "#2"],
      ["PageDown", undefined, "s3", [], "#3"],
      ["ArrowRight", undefined, "s3", ["s3a"], "#3"],
      ["ArrowRight", undefined, "s3", ["s3a"], "#3"],
      ["Space", undefined, "s3", ["s3a"], "#3"],
      ["PageDown", undefined, "s3", ["s3a"], "#3"],
      ["ArrowDown", undefined, "s3", ["s3a"], "#3"],
      ["ArrowLeft", undefined, "s3", [], "#3"],
      ["ArrowUp", undefined, "s2", [], "#2"],
      ["PageUp", undefined, "s1", ["s1a", "s1b"], "#1"],
      ["Space", "Shift", "s1", ["s1a"], "#1"],
      ["End", undefined, "s3", ["s3a"], "#3"],
      ["Home", undefined, "s1", [], "#1"],
      ["End", undefined, "s3", ["s3a"], "#3"],
    ];
    for (const [key, modifier, current, shown, hash] of steps) {
      await press(page, key, modifier);
      await expectState(page, current, shown, hash, `${modifier ? `${modifier}+` : ""}${key}`);
    }
    assert.equal((await requireHud(page)).counter, "3 / 3");
    await press(page, "Escape");
    assert.equal((await stateOf(page)).active, false, "Esc는 발표를 끝낸다");
  });
});

test("해시: ^#\\d+$만 읽고 범위 밖이나 숫자가 아니면 1번에서 시작하며, 종료하면 시작 전 URL로 돌아간다", { timeout: TEST_TIMEOUT_MS }, async () => {
  await withDeck(await navDeck(), async (deck) => {
    const cases: Array<[string, string]> = [
      ["#2", "s2"],
      ["#3", "s3"],
      ["#1", "s1"],
      ["#0", "s1"],
      ["#4", "s1"],
      ["#999", "s1"],
      ["#abc", "s1"],
      ["#2x", "s1"],
      ["#-2", "s1"],
      ["", "s1"],
    ];
    for (const [hash, expected] of cases) {
      await deck.page.evaluate((value: string) => history.replaceState(null, "", value || location.pathname), hash);
      const before = await snapshot(deck.page);
      await startOk(deck);
      const state = await stateOf(deck.page);
      assert.equal(state.current, expected, `해시 ${JSON.stringify(hash)}`);
      assert.deepEqual(state.shownSteps, [], `해시 ${JSON.stringify(hash)}: 단계 0에서 시작`);
      assert.equal(state.hash, `#${state.number}`, "시작하면 #N으로 맞춘다");
      await stopOk(deck);
      assert.equal((await snapshot(deck.page)).href, before.href, `해시 ${JSON.stringify(hash)}: URL 원복`);
    }
  });
});

const pressAndRead = async (page: Page, key: KeyInput, modifier?: KeyInput) => {
  await page.evaluate(() => {
    const scope = window as unknown as { seenKeys: KeyboardEvent[]; authorKeys: string[] };
    scope.seenKeys.length = 0;
    scope.authorKeys.length = 0;
  });
  await press(page, key, modifier);
  return page.evaluate(() => {
    const scope = window as unknown as { seenKeys: KeyboardEvent[]; authorKeys: string[] };
    const event = scope.seenKeys.at(-1)!;
    return { key: event.key, prevented: event.defaultPrevented, authorSaw: scope.authorKeys.length > 0 };
  });
};

test("수정 키 조합, 처리하지 않는 키, 입력 요소 포커스는 가로채지 않는다", { timeout: TEST_TIMEOUT_MS }, async () => {
  await withDeck(await writeDeck("keys.html", { body: KEYS_BODY }), async (deck) => {
    const { page } = deck;
    await startOk(deck);
    const ignored: Array<[KeyInput, KeyInput | undefined]> = [
      ["ArrowRight", "Control"],
      ["ArrowRight", "Alt"],
      ["ArrowDown", "Meta"],
      ["KeyA", undefined],
      ["KeyQ", undefined],
      ["Enter", undefined],
    ];
    for (const [key, modifier] of ignored) {
      const result = await pressAndRead(page, key, modifier);
      assert.equal(result.prevented, false, `${modifier ?? ""}+${key}는 preventDefault하지 않는다`);
      assert.equal(result.authorSaw, true, `${modifier ?? ""}+${key}는 작성자 처리기에 전달된다`);
      await expectState(page, "k1", [], "#1", `${modifier ?? ""}+${key} 뒤 상태 그대로`);
    }
    for (const selector of ["#probe-input", "#probe-textarea", "#probe-select", "#probe-editable"]) {
      await page.focus(selector);
      const result = await pressAndRead(page, "ArrowRight");
      assert.equal(result.prevented, false, `${selector} 포커스에서는 가로채지 않는다`);
      assert.equal(result.authorSaw, true);
      await expectState(page, "k1", [], "#1", `${selector} 포커스`);
      await page.$eval(selector, (element) => (element as HTMLElement).blur());
    }
    const handled = await pressAndRead(page, "ArrowRight");
    assert.deepEqual(handled, { key: "ArrowRight", prevented: true, authorSaw: false });
    await expectState(page, "k1", ["k1a"], "#1", "포커스를 뺀 뒤에는 처리한다");
    await stopOk(deck);
  });
});

test("작성자의 keydown 처리기가 있어도 이중 이동이 없고, 종료하면 작성자 처리기가 다시 키를 받는다", { timeout: TEST_TIMEOUT_MS }, async () => {
  await withDeck(await writeDeck("author-keys.html", { body: KEYS_BODY }), async (deck) => {
    const { page } = deck;
    await startOk(deck);
    for (const key of ["ArrowRight", "ArrowRight", "Space", "End", "Home", "PageDown"] as KeyInput[]) {
      const result = await pressAndRead(page, key);
      assert.equal(result.prevented, true, `${key}는 preventDefault한다`);
      assert.equal(result.authorSaw, false, `${key}는 작성자 처리기에 전달되지 않는다`);
    }
    await expectState(page, "k1", ["k1a"], "#1", "처리한 키만큼만 이동(→ → Space End Home PageDown)");
    const escape = await pressAndRead(page, "Escape");
    assert.equal(escape.prevented, true);
    assert.equal((await stateOf(page)).active, false);
    const afterStop = await pressAndRead(page, "ArrowRight");
    assert.deepEqual(afterStop, { key: "ArrowRight", prevented: false, authorSaw: true });
  });
});

const ASPECTS = [
  { value: "16:9", canvasWidth: 1920 },
  { value: "4:3", canvasWidth: 1440 },
  { value: "1:1", canvasWidth: 1080 },
  { value: "21:9", canvasWidth: 2520 },
];
const VIEWPORTS = [
  { width: 1000, height: 700 },
  { width: 320, height: 200 },
  { width: 400, height: 900 },
];

test("I7: 16:9, 4:3, 1:1, 21:9에서 렌더 비율 오차가 1px 이내이고, 작은 뷰포트와 창 크기 변경에서도 맞춰 중앙에 둔다", { timeout: TEST_TIMEOUT_MS }, async () => {
  for (const { value, canvasWidth } of ASPECTS) {
    const url = await writeDeck(`aspect-${value.replace(":", "-")}.html`, {
      head: slideSnippet(canvasWidth),
      bodyAttributes: `data-aspect="${value}"`,
      body: `<section class="slide" id="a1"><h1>${value}</h1></section><section class="slide" id="a2"><h1>둘째</h1></section>`,
    });
    await withDeck(url, async (deck) => {
      const { page } = deck;
      await page.setViewport(VIEWPORTS[0]!);
      await startOk(deck);
      assertFitted(await currentBox(page), canvasWidth, 1080, `${value} 시작`);
      for (const viewport of VIEWPORTS.slice(1)) {
        await page.setViewport(viewport);
        await page.waitForFunction((width: number) => window.innerWidth === width, { timeout: WAIT_TIMEOUT_MS }, viewport.width);
        await page.waitForFunction(
          (width: number, height: number) => {
            const rect = document.querySelector("[data-podium-current]")!.getBoundingClientRect();
            return Math.abs(rect.width - width * Math.min(innerWidth / width, innerHeight / height)) <= 1;
          },
          { timeout: WAIT_TIMEOUT_MS },
          canvasWidth,
          1080,
        );
        assertFitted(await currentBox(page), canvasWidth, 1080, `${value} ${viewport.width}×${viewport.height}`);
      }
      await press(page, "ArrowRight");
      assertFitted(await currentBox(page), canvasWidth, 1080, `${value} 다음 슬라이드`);
      await stopOk(deck);
    });
  }
});

test("transform·filter·contain·perspective가 걸린 조상 안의 슬라이드도 화면 중앙에 맞추고 경고를 내지 않으며 원복한다", { timeout: TEST_TIMEOUT_MS }, async () => {
  const url = await writeDeck("transformed.html", {
    body: `<main id="stage" style="transform: translate(150px, 40px) scale(0.5); filter: blur(0px); contain: paint; perspective: 400px; will-change: transform; opacity: 0.9">
      <section class="slide" id="t1"><h1>변형된 조상</h1></section><section class="slide" id="t2"><h1>둘째</h1></section></main>`,
  });
  await withDeck(url, async (deck) => {
    const { page } = deck;
    await page.setViewport({ width: 960, height: 600 });
    const before = await snapshot(page);
    await startOk(deck);
    assertFitted(await currentBox(page), 1920, 1080, "변형된 조상");
    assert.equal((await requireHud(page)).toast, "", "위치 경고가 없어야 한다");
    await press(page, "ArrowRight");
    assertFitted(await currentBox(page), 1920, 1080, "변형된 조상의 둘째 슬라이드");
    await stopOk(deck);
    assert.deepEqual(await snapshot(page), before);
  });
});

test("위치가 2px 이상 어긋나면 HUD에 경고하고, display:none 슬라이드는 block으로 강제하며 경고한다", { timeout: TEST_TIMEOUT_MS }, async () => {
  const shifted = await writeDeck("shifted.html", { body: `<section class="slide" id="x1" style="translate: 300px 0"><h1>어긋남</h1></section>` });
  await withDeck(shifted, async (deck) => {
    const before = await snapshot(deck.page);
    await startOk(deck);
    assert.match((await requireHud(deck.page)).toast, new RegExp(STRINGS.positionWarning));
    await stopOk(deck);
    assert.deepEqual(await snapshot(deck.page), before);
  });

  const hidden = await writeDeck("hidden.html", {
    head: `${slideSnippet(1920)}<style>section.slide { display: none } section.slide.shown { display: block }</style>`,
    body: `<section class="slide shown" id="h1"><h1>보임</h1></section><section class="slide" id="h2"><h1>숨김</h1></section>`,
  });
  await withDeck(hidden, async (deck) => {
    const { page } = deck;
    const before = await snapshot(page);
    await startOk(deck);
    assert.equal((await requireHud(page)).toast, "", "보이는 슬라이드에는 경고하지 않는다");
    await press(page, "ArrowRight");
    await expectState(page, "h2", [], "#2", "숨긴 슬라이드를 보이게 한다");
    assert.equal(await page.$eval("#h2", (element) => getComputedStyle(element).display), "block");
    assertFitted(await currentBox(page), 1920, 1080, "강제로 보인 슬라이드");
    assert.match((await requireHud(page)).toast, new RegExp(STRINGS.displayWarning));
    await press(page, "ArrowLeft");
    assert.equal(await page.$eval("#h1", (element) => getComputedStyle(element).display), "block", "작성자 display를 그대로 둔다");
    await stopOk(deck);
    assert.deepEqual(await snapshot(page), before);
  });
});

const animationOf = (page: Page) =>
  page.evaluate(() => {
    const current = document.querySelector("[data-podium-current]")!;
    const style = getComputedStyle(current);
    const keyframeProperties = new Set<string>();
    for (const sheet of Array.from(document.styleSheets)) {
      for (const rule of Array.from(sheet.cssRules)) {
        if (!(rule instanceof CSSKeyframesRule) || rule.name !== style.animationName) continue;
        for (const frame of Array.from(rule.cssRules) as CSSKeyframeRule[]) {
          for (let index = 0; index < frame.style.length; index += 1) keyframeProperties.add(frame.style.item(index));
        }
      }
    }
    return {
      id: current.id,
      direction: current.getAttribute("data-podium-dir"),
      name: style.animationName,
      duration: style.animationDuration,
      keyframeProperties: [...keyframeProperties].sort(),
    };
  });

test("전환: 진입하는 슬라이드에만 opacity와 translate 애니메이션을 주고, prefers-reduced-motion이면 없다", { timeout: TEST_TIMEOUT_MS }, async () => {
  const url = await writeDeck("transitions.html", {
    bodyAttributes: `data-transition="fade"`,
    body: `<section class="slide" id="f1"><h1>fade 덱</h1></section>
      <section class="slide" id="f2" data-transition="slide"><h1>slide</h1></section>
      <section class="slide" id="f3" data-transition="none"><h1>none</h1></section>`,
  });
  await withDeck(url, async (deck) => {
    const { page } = deck;
    await startOk(deck);
    const atStart = await animationOf(page);
    assert.equal(atStart.name, "none", "시작 슬라이드에는 전환이 없다");
    assert.equal(atStart.direction, null);

    await press(page, "ArrowRight");
    const slideForward = await animationOf(page);
    assert.equal(slideForward.id, "f2");
    assert.equal(slideForward.direction, "forward");
    assert.notEqual(slideForward.name, "none");
    assert.ok(slideForward.keyframeProperties.includes("translate"), JSON.stringify(slideForward));
    assert.ok(slideForward.keyframeProperties.every((property) => property === "translate" || property === "opacity"), JSON.stringify(slideForward));

    await press(page, "ArrowRight");
    assert.equal((await animationOf(page)).name, "none", "data-transition=none");

    await press(page, "ArrowLeft");
    const slideBackward = await animationOf(page);
    assert.equal(slideBackward.direction, "backward");
    assert.notEqual(slideBackward.name, slideForward.name, "slide는 방향에 따라 다른 이동");

    await press(page, "ArrowLeft");
    const fade = await animationOf(page);
    assert.equal(fade.id, "f1");
    assert.equal(fade.duration, "0.2s");
    assert.deepEqual(fade.keyframeProperties, ["opacity"]);
    const transform = await page.$eval("#f1", (element) => getComputedStyle(element).transform);
    assert.match(transform, /^matrix\(/, "배율은 transform이 맡고 전환이 덮어쓰지 않는다");

    await page.emulateMediaFeatures([{ name: "prefers-reduced-motion", value: "reduce" }]);
    await press(page, "ArrowRight");
    assert.equal((await animationOf(page)).name, "none", "reduce이면 전환 없음");
    await press(page, "ArrowLeft");
    assert.equal((await animationOf(page)).name, "none");
    await page.emulateMediaFeatures([]);
    await stopOk(deck);
  });
});

test("data-skip 슬라이드는 번호를 받지 않고 숨으며, 번호와 해시는 제외 뒤 순번이다", { timeout: TEST_TIMEOUT_MS }, async () => {
  await withDeck(fixtureUrl("skip.html"), async (deck) => {
    const { page } = deck;
    const response = await startOk(deck);
    assert.equal(response.total, 3);
    const marks = await page.evaluate(() =>
      Array.from(document.querySelectorAll("section.slide"), (element) => [
        element.id,
        element.getAttribute("data-podium-slide"),
        element.hasAttribute("data-podium-skip"),
      ]),
    );
    assert.deepEqual(marks, [
      ["k-bare", null, true],
      ["k-false", "1", false],
      ["k-upper", "2", false],
      ["k-true", null, true],
      ["k-zero", null, true],
      ["k-no", null, true],
      ["k-plain", "3", false],
      ["k-empty", null, true],
      ["k-spaced", null, true],
    ]);
    await expectState(page, "k-false", [], "#1", "시작");
    await press(page, "End");
    await expectState(page, "k-plain", [], "#3", "끝");
    assert.equal((await requireHud(page)).counter, "3 / 3");
    await stopOk(deck);
  });
});

test("200장 덱을 제한 시간 안에 시작하고 끝까지 이동한다", { timeout: TEST_TIMEOUT_MS }, async () => {
  await withDeck(fixtureUrl("large-200.html"), async (deck) => {
    const started = performance.now();
    const response = await startOk(deck);
    const elapsed = performance.now() - started;
    assert.equal(response.total, 200);
    assert.ok(elapsed < START_TIME_LIMIT_MS, `시작 왕복 ${Math.round(elapsed)}ms`);
    await press(deck.page, "End");
    const state = await stateOf(deck.page);
    assert.deepEqual(
      { current: state.current, hash: state.hash, shownSteps: state.shownSteps.length, visibleSlides: state.visibleSlides },
      { current: "s200", hash: "#200", shownSteps: 4, visibleSlides: ["s200"] },
      "End는 마지막 슬라이드의 모든 단계",
    );
    assert.equal((await requireHud(deck.page)).counter, "200 / 200");
    await stopOk(deck);
  });
});

test("I1: 발표하는 동안 페이지에서 나가는 요청이 없다", { timeout: TEST_TIMEOUT_MS }, async () => {
  await withDeck(pathToFileURL(DEMO_DECK).href, async (deck) => {
    const loaded = deck.requests.length;
    await startOk(deck);
    for (const key of ["ArrowRight", "ArrowRight", "End", "Home", "KeyF"] as KeyInput[]) await press(deck.page, key);
    await requireHud(deck.page);
    await stopOk(deck);
    assert.deepEqual(deck.requests.slice(loaded), [], "발표 중 요청");
  });
});

test("HUD: 닫힌 Shadow DOM, html의 마지막 자식, 번호·힌트·이동 버튼, 유휴 2초 뒤 숨김", { timeout: TEST_TIMEOUT_MS }, async () => {
  await withDeck(await navDeck(), async (deck) => {
    const { page } = deck;
    await startOk(deck);
    const hud = await requireHud(page);
    assert.equal(hud.shadowRootType, "closed");
    assert.equal(hud.isLastChildOfHtml, true);
    assert.equal(await page.$eval("[data-podium-hud]", (host) => host.shadowRoot), null, "페이지 스크립트는 HUD 내부를 볼 수 없다");
    assert.equal(hud.counter, "1 / 3");
    assert.equal(hud.hint, STRINGS.hint);
    assert.equal(hud.idle, false, "시작 직후에는 보인다");

    await clickNode(page, hud.next);
    await expectState(page, "s1", ["s1a"], "#1", "다음 버튼");
    await clickNode(page, hud.next);
    await clickNode(page, hud.next);
    await expectState(page, "s2", [], "#2", "다음 버튼 두 번");
    assert.equal((await requireHud(page)).counter, "2 / 3");
    await clickNode(page, hud.prev);
    await expectState(page, "s1", ["s1a", "s1b"], "#1", "이전 버튼");
    await press(page, "ArrowRight");
    await expectState(page, "s2", [], "#2", "버튼을 누른 뒤에도 키가 동작한다");

    await page.mouse.move(1, 1);
    const shownAt = Date.now();
    await press(page, "ArrowLeft");
    await waitForHud(page, (view) => view.idle, HUD_IDLE_MS + 3_000);
    assert.ok(Date.now() - shownAt >= HUD_IDLE_MS - 200, "유휴 2초 전에는 숨지 않는다");
    await press(page, "ArrowRight");
    assert.equal((await requireHud(page)).idle, false, "이동하면 다시 보인다");
    await stopOk(deck);
  });
});

test("F 키 뒤에도 발표와 HUD가 유지된다(PODIUM_E2E_FULLSCREEN=1이면 전체화면도 확인)", { timeout: TEST_TIMEOUT_MS }, async () => {
  await withDeck(await navDeck(), async (deck) => {
    const { page } = deck;
    const before = await snapshot(page);
    await startOk(deck);
    await press(page, "KeyF");
    if (CHECK_FULLSCREEN) await page.waitForFunction(() => document.fullscreenElement !== null, { timeout: WAIT_TIMEOUT_MS });
    await expectState(page, "s1", [], "#1", "F 뒤");
    assert.equal((await requireHud(page)).counter, "1 / 3");
    await press(page, "ArrowRight");
    await expectState(page, "s1", ["s1a"], "#1", "F 뒤 이동");
    if (CHECK_FULLSCREEN) {
      await press(page, "KeyF");
      await page.waitForFunction(() => document.fullscreenElement === null, { timeout: WAIT_TIMEOUT_MS });
      await expectState(page, "s1", ["s1a"], "#1", "전체화면 해제 뒤");
    }
    await stopOk(deck);
    if (CHECK_FULLSCREEN) assert.equal(await page.evaluate(() => document.fullscreenElement), null);
    assert.deepEqual(await snapshot(page), before);
  });
});

test("keydown, resize, pagehide 리스너는 발표 중에만 걸리고 Esc나 stop으로 끝내면 해제된다", { timeout: TEST_TIMEOUT_MS }, async () => {
  await withDeck(await navDeck(), async (deck) => {
    const { page } = deck;
    await stopOk(deck);
    const idle = await windowListenerCounts(page);
    assert.deepEqual(idle, { keydown: 0, resize: 0, pagehide: 0 }, "주입만 해서는 리스너를 걸지 않는다");
    await startOk(deck);
    const during = await windowListenerCounts(page);
    for (const type of LISTENER_TYPES) assert.equal(during[type], idle[type]! + 1, `${type} 리스너 하나`);
    await press(page, "Escape");
    assert.deepEqual(await windowListenerCounts(page), idle, "Esc 뒤 해제");
    await startOk(deck);
    await stopOk(deck);
    assert.deepEqual(await windowListenerCounts(page), idle, "stop 뒤 해제");
  });
});
