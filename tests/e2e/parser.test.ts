import { after, before, test } from "node:test";
import assert from "node:assert/strict";
import { readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { pathToFileURL } from "node:url";
import puppeteer from "puppeteer";
import type { Browser } from "puppeteer";
import { bundleForPage, makeTempDir, removeTempDir, repoRoot } from "./helpers/index.ts";

// The parser needs a real DOM but no extension, so a plain headless Chrome page is enough (D9, D12).
const FIXTURE_DIR = path.join(repoRoot, "tests/fixtures/decks");
const DEMO_DECK = path.join(repoRoot, "examples/demo-deck.html");
const GUIDE_DOC = path.join(repoRoot, "docs/spec/claude-code-guide.md");
const PARSE_TIME_LIMIT_MS = 1000;

interface StepSummary { id: string; key: number; step: number }
interface SlideSummary {
  id: string;
  number: number;
  title: string;
  notes: string;
  transition: string;
  stepCount: number;
  steps: StepSummary[];
}
interface DeckSummary {
  unchanged: boolean;
  elapsedMs: number;
  aspect: { w: number; h: number; canvasWidth: number; canvasHeight: number };
  transition: string;
  slides: SlideSummary[];
  skipped: string[];
  warnings: { code: string; message: string }[];
}

let browser: Browser;
let parserBundle: string;

before(async () => {
  parserBundle = await bundleForPage("src/shared/convention.ts");
  browser = await puppeteer.launch({ headless: true });
});

after(async () => {
  await browser?.close();
});

// Runs inside the page; must stay self-contained because Puppeteer serializes it.
const summarizeDeck = (rootSelector: string | null) => {
  const podium = (globalThis as any).Podium;
  const root = rootSelector === null ? document : document.querySelector(rootSelector);
  const idOf = (element: Element) => element.id || element.tagName.toLowerCase();
  const before = document.documentElement.outerHTML;
  const startedAt = performance.now();
  const deck = podium.parseDeck(root);
  const elapsedMs = performance.now() - startedAt;
  return {
    unchanged: document.documentElement.outerHTML === before,
    elapsedMs,
    aspect: deck.aspect,
    transition: deck.transition,
    skipped: deck.skipped.map(idOf),
    warnings: deck.warnings.map((warning: any) => ({ code: warning.code, message: warning.message })),
    slides: deck.slides.map((slide: any) => ({
      id: idOf(slide.element),
      number: slide.number,
      title: slide.title,
      notes: slide.notes,
      transition: slide.transition,
      stepCount: slide.stepCount,
      steps: slide.steps.map((step: any) => ({ id: idOf(step.element), key: step.key, step: step.step })),
    })),
  };
};

const parseFile = async (filePath: string, rootSelector: string | null = null): Promise<DeckSummary> => {
  const page = await browser.newPage();
  try {
    await page.goto(pathToFileURL(filePath).href, { waitUntil: "load" });
    await page.addScriptTag({ content: parserBundle });
    return await page.evaluate(summarizeDeck, rootSelector);
  } finally {
    await page.close();
  }
};

const parseFixture = (name: string, rootSelector: string | null = null) => parseFile(path.join(FIXTURE_DIR, name), rootSelector);

const ASPECT_16_9 = { w: 16, h: 9, canvasWidth: 1920, canvasHeight: 1080 };
const codesOf = (deck: DeckSummary) => deck.warnings.map((warning) => warning.code);
const idsOf = (deck: DeckSummary) => deck.slides.map((slide) => slide.id);
const stepsOf = (slide: SlideSummary | undefined) => slide?.steps.map(({ id, key, step }) => `${id}:${key}:${step}`);

test("minimal: section.slide만 있으면 기본값으로 동작한다", async () => {
  const deck = await parseFixture("minimal.html");
  assert.equal(deck.unchanged, true, "I3: parseDeck은 문서를 바꾸지 않는다");
  assert.deepEqual(deck.aspect, ASPECT_16_9);
  assert.equal(deck.transition, "none");
  assert.deepEqual(deck.slides, [
    { id: "m1", number: 1, title: "슬라이드 1", notes: "", transition: "none", stepCount: 0, steps: [] },
    { id: "m2", number: 2, title: "슬라이드 2", notes: "", transition: "none", stepCount: 0, steps: [] },
  ]);
  assert.deepEqual(deck.skipped, []);
  assert.deepEqual(deck.warnings, []);
});

test("full: 모든 속성과 제목·노트·전환 규칙", async () => {
  const deck = await parseFixture("full.html");
  assert.equal(deck.unchanged, true);
  assert.deepEqual(deck.aspect, { w: 4, h: 3, canvasWidth: 1440, canvasHeight: 1080 });
  assert.equal(deck.transition, "fade");
  assert.deepEqual(idsOf(deck), ["intro", "heading", "h3", "untitled", "unknown"]);
  assert.deepEqual(deck.slides.map((slide) => slide.number), [1, 2, 3, 4, 5]);
  assert.deepEqual(deck.slides.map((slide) => slide.title), ["소개 슬라이드", "두 번째 제목", "세 번째", "슬라이드 4", "모르는 속성"]);
  assert.deepEqual(deck.slides.map((slide) => slide.notes), ["발표자 노트 첫 줄\n둘째 줄", "짧은 노트\n요소 노트", "", "", ""]);
  assert.deepEqual(deck.slides.map((slide) => slide.transition), ["fade", "slide", "none", "fade", "fade"]);
  assert.deepEqual(stepsOf(deck.slides[0]), ["intro-a:1:1", "intro-b:2:2"]);
  assert.deepEqual(deck.slides.map((slide) => slide.stepCount), [2, 0, 0, 0, 0]);
  assert.deepEqual(deck.skipped, ["draft"]);
  assert.deepEqual(deck.warnings, []);
});

test("full: ParentNode(body)를 넘겨도 문서를 넘긴 것과 결과가 같다", async () => {
  const fromDocument = await parseFixture("full.html");
  const fromBody = await parseFixture("full.html", "body");
  assert.deepEqual({ ...fromBody, elapsedMs: 0 }, { ...fromDocument, elapsedMs: 0 });
});

test("empty: 슬라이드 0장이면 빈 목록이고 경고는 없다", async () => {
  const deck = await parseFixture("empty.html");
  assert.equal(deck.unchanged, true);
  assert.deepEqual(deck.slides, []);
  assert.deepEqual(deck.skipped, []);
  assert.deepEqual(deck.warnings, []);
  assert.deepEqual(deck.aspect, ASPECT_16_9);
});

test("nested: 중첩 슬라이드는 부모의 내용이며 nested-slide 경고를 남긴다", async () => {
  const deck = await parseFixture("nested.html");
  assert.equal(deck.unchanged, true);
  assert.deepEqual(idsOf(deck), ["outer", "next"]);
  const [outer] = deck.slides;
  assert.equal(outer?.title, "바깥");
  assert.equal(outer?.notes, "안쪽 노트\n바깥 노트");
  assert.equal(outer?.transition, "none", "중첩 슬라이드의 data-transition은 읽지 않는다");
  assert.deepEqual(stepsOf(outer), ["inner-step:1:1"]);
  assert.deepEqual(deck.skipped, [], "중첩 슬라이드의 data-skip은 읽지 않는다");
  assert.deepEqual(codesOf(deck), ["nested-slide", "nested-slide"]);
});

test("skip: 값 없음과 false 이외의 값은 제외하고, 발표 순번은 제외 뒤 1부터", async () => {
  const deck = await parseFixture("skip.html");
  assert.equal(deck.unchanged, true);
  assert.deepEqual(idsOf(deck), ["k-false", "k-upper", "k-plain"]);
  assert.deepEqual(deck.slides.map((slide) => slide.number), [1, 2, 3]);
  assert.deepEqual(deck.slides.map((slide) => slide.title), ["슬라이드 1", "슬라이드 2", "슬라이드 3"]);
  assert.deepEqual(deck.skipped, ["k-bare", "k-true", "k-zero", "k-no", "k-empty", "k-spaced"]);
  assert.deepEqual(deck.warnings, []);
});

test("all-skipped: 모두 data-skip이면 발표 슬라이드는 0장이고 제외 목록에 모두 있다", async () => {
  const deck = await parseFixture("all-skipped.html");
  assert.equal(deck.unchanged, true);
  assert.deepEqual(deck.slides, []);
  assert.deepEqual(deck.skipped, ["a", "b"]);
  assert.deepEqual(deck.warnings, []);
});

test("steps: 단계 키와 실제 단계 번호 규칙", async () => {
  const deck = await parseFixture("steps.html");
  assert.equal(deck.unchanged, true);
  const [auto, mixed, same, self, none, upper] = deck.slides;
  assert.deepEqual(stepsOf(auto), ["a1:1:1", "a2:2:2", "a3:3:3"]);
  assert.deepEqual(stepsOf(mixed), ["m1:3:3", "m2:4:4", "m3:1:1", "m4:2:2"]);
  assert.deepEqual(stepsOf(same), ["n1:2:1", "n2:2:1", "n3:5:2", "n4:6:3"]);
  assert.deepEqual(stepsOf(self), ["o1:1:1", "o2:2:2"]);
  assert.deepEqual(stepsOf(none), []);
  assert.deepEqual(stepsOf(upper), ["q1:9999:1", "q2:10000:2"]);
  assert.deepEqual(deck.slides.map((slide) => slide.stepCount), [3, 4, 3, 2, 0, 2]);
  assert.deepEqual(deck.warnings, []);
});

test("invalid-values: 잘못된 비율·전환·단계는 기본값과 경고", async () => {
  const deck = await parseFixture("invalid-values.html");
  assert.equal(deck.unchanged, true);
  assert.deepEqual(deck.aspect, ASPECT_16_9);
  assert.equal(deck.transition, "none");
  assert.deepEqual(deck.slides.map((slide) => slide.transition), ["none", "fade"]);
  assert.deepEqual(stepsOf(deck.slides[0]), ["i1:1:1", "i2:2:2", "i3:3:3", "i4:4:4", "i5:2:2"]);
  assert.equal(deck.slides[0]?.stepCount, 4);
  assert.deepEqual(codesOf(deck), [
    "invalid-aspect",
    "invalid-transition",
    "invalid-transition",
    "invalid-step",
    "invalid-step",
    "invalid-step",
    "invalid-step",
  ]);
  assert.match(deck.warnings[0]?.message ?? "", /16x9/);
  assert.match(deck.warnings[1]?.message ?? "", /zoom/);
  assert.match(deck.warnings[2]?.message ?? "", /spin/);
});

test("invalid-aspect-range: 1:4~4:1 밖의 비율은 기본값과 invalid-aspect", async () => {
  const deck = await parseFixture("invalid-aspect-range.html");
  assert.deepEqual(deck.aspect, ASPECT_16_9);
  assert.equal(deck.transition, "slide");
  assert.deepEqual(codesOf(deck), ["invalid-aspect"]);
});

test("aspect-21-9: 공백이 붙은 21:9는 2520×1080 캔버스", async () => {
  const deck = await parseFixture("aspect-21-9.html");
  assert.deepEqual(deck.aspect, { w: 21, h: 9, canvasWidth: 2520, canvasHeight: 1080 });
  assert.deepEqual(deck.warnings, []);
});

test("notes-html: 노트의 HTML은 해석하지 않고 텍스트로만 쓴다", async () => {
  const deck = await parseFixture("notes-html.html");
  assert.equal(deck.unchanged, true);
  const [htmlNotes, blankNotes, noNotes] = deck.slides;
  assert.equal(htmlNotes?.notes, "<b>굵게</b> & <img src=x onerror=alert(1)>\n첫 문단둘째 <i>문단</i>");
  assert.equal(blankNotes?.notes, "남는 노트\n후손 노트도 문서 순서대로");
  assert.equal(noNotes?.notes, "");
});

test("notes-long: 1만 자 노트를 그대로 돌려준다", async () => {
  const deck = await parseFixture("notes-long.html");
  assert.equal(deck.slides[0]?.notes.length, 10_000);
  assert.ok(deck.slides[0]?.notes.startsWith("가나다라마바사아자차"));
});

test("embedded-media: iframe·video·canvas가 있어도 파싱하고 iframe 안 슬라이드는 세지 않는다", async () => {
  const deck = await parseFixture("embedded-media.html");
  assert.equal(deck.unchanged, true);
  assert.deepEqual(idsOf(deck), ["media-iframe", "media-video", "media-canvas"]);
  assert.deepEqual(deck.slides.map((slide) => slide.title), ["iframe", "video", "canvas"]);
  assert.deepEqual(stepsOf(deck.slides[1]), ["video-step:1:1"]);
  assert.deepEqual(deck.warnings, []);
});

test("large-200: 슬라이드 200장을 1초 안에 파싱한다", async () => {
  const deck = await parseFixture("large-200.html");
  assert.equal(deck.unchanged, true);
  assert.equal(deck.slides.length, 200);
  assert.ok(deck.elapsedMs < PARSE_TIME_LIMIT_MS, `파싱 시간 ${deck.elapsedMs}ms`);
  const last = deck.slides[199];
  assert.equal(last?.number, 200);
  assert.equal(last?.title, "슬라이드 제목 200");
  assert.equal(last?.notes, "200번 슬라이드 노트");
  assert.equal(last?.stepCount, 3);
  assert.deepEqual(last?.steps.map((step) => step.step), [1, 2, 2, 3]);
  assert.deepEqual(deck.warnings, []);
});

test("demo deck: 데모 덱은 경고 없이 모든 규약 기능을 쓴다", async () => {
  const deck = await parseFile(DEMO_DECK);
  assert.equal(deck.unchanged, true);
  assert.deepEqual(deck.warnings, []);
  const totalSlides = deck.slides.length + deck.skipped.length;
  assert.ok(totalSlides >= 8 && totalSlides <= 10, `전체 ${totalSlides}장`);
  assert.equal(deck.skipped.length, 1, "data-skip 슬라이드 1장");
  assert.ok(deck.slides.some((slide) => slide.stepCount > 0), "data-step");
  assert.ok(deck.slides.some((slide) => slide.notes.length > 0), "노트");
  assert.ok(deck.slides.every((slide) => !slide.title.startsWith("슬라이드 ")), "모든 슬라이드에 제목");
  assert.ok(new Set(deck.slides.map((slide) => slide.transition)).size >= 2, "슬라이드별 data-transition");
});

test("demo deck 원문: data-notes와 aside.notes, data-title을 모두 쓴다", async () => {
  const html = await readFile(DEMO_DECK, "utf8");
  assert.match(html, /data-notes="/);
  assert.match(html, /<aside class="notes">/);
  assert.match(html, /data-title="/);
  assert.match(html, /<body[^>]*data-transition="/);
  assert.doesNotMatch(html, /(?:src|href)\s*=\s*["']?(?:https?:)?\/\//i, "외부 리소스 없음");
  assert.doesNotMatch(html, /@import|url\(\s*["']?(?:https?:)?\/\//i, "외부 CSS 리소스 없음");
});

test("안내 문서의 HTML 예시 덱은 경고 없이 파싱된다", async () => {
  const guide = await readFile(GUIDE_DOC, "utf8");
  const examples = [...guide.matchAll(/```html\n(<!doctype html>[\s\S]*?)```/gi)].map((match) => match[1] ?? "");
  assert.ok(examples.length >= 2, `예시 덱 ${examples.length}개`);
  const tempDir = await makeTempDir();
  try {
    for (const [index, html] of examples.entries()) {
      const filePath = path.join(tempDir, `guide-example-${index + 1}.html`);
      await writeFile(filePath, html);
      const deck = await parseFile(filePath);
      assert.deepEqual(deck.warnings, [], `예시 ${index + 1}`);
      assert.ok(deck.slides.length >= 1, `예시 ${index + 1}의 슬라이드 수`);
      assert.equal(deck.unchanged, true);
    }
  } finally {
    await removeTempDir(tempDir);
  }
});
