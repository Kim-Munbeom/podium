// Podium Slide Convention v1 parser, the executable form of docs/spec/convention.md.
// Read-only by contract (invariant I3): nothing here may mutate the document.

export type Transition = "none" | "fade" | "slide";

export type WarningCode = "invalid-aspect" | "invalid-transition" | "invalid-step" | "nested-slide";

export interface Aspect {
  w: number;
  h: number;
  canvasWidth: number;
  canvasHeight: number;
}

export interface StepKey {
  /** Explicit key, or null when the step is numbered from the previous step element. */
  key: number | null;
  valid: boolean;
}

export interface DeckWarning {
  code: WarningCode;
  message: string;
}

export interface SlideStep {
  element: Element;
  key: number;
  /** 1-based rank of `key` among the distinct keys of the slide. */
  step: number;
}

export interface Slide {
  element: Element;
  /** 1-based presentation order after removing skipped slides. */
  number: number;
  title: string;
  notes: string;
  transition: Transition;
  steps: SlideStep[];
  stepCount: number;
}

export interface Deck {
  aspect: Aspect;
  transition: Transition;
  slides: Slide[];
  skipped: Element[];
  warnings: DeckWarning[];
}

const CANVAS_HEIGHT = 1080;
const MIN_INTEGER = 1;
const MAX_INTEGER = 9999;
const MAX_RATIO = 4;
const DEFAULT_ASPECT_VALUE = "16:9";
const DEFAULT_TRANSITION: Transition = "none";
const TRANSITIONS: readonly Transition[] = ["none", "fade", "slide"];
const DOCUMENT_NODE = 9;

const SLIDE_SELECTOR = "section.slide";
const HEADING_SELECTOR = "h1, h2, h3";
const NOTES_SELECTOR = "aside.notes";
const STEP_SELECTOR = "[data-step]";

const INTEGER_PATTERN = /^\d+$/;
const ASPECT_PATTERN = /^(\d+):(\d+)$/;
const WHITESPACE_RUN = /\s+/g;

const parseBoundedInteger = (text: string): number | null => {
  if (!INTEGER_PATTERN.test(text)) return null;
  const value = Number(text);
  return value >= MIN_INTEGER && value <= MAX_INTEGER ? value : null;
};

export const parseAspect = (value: string): Aspect | null => {
  const match = ASPECT_PATTERN.exec(value.trim());
  if (!match) return null;
  const w = parseBoundedInteger(match[1] ?? "");
  const h = parseBoundedInteger(match[2] ?? "");
  if (w === null || h === null) return null;
  if (w > h * MAX_RATIO || h > w * MAX_RATIO) return null;
  return { w, h, canvasWidth: Math.round((CANVAS_HEIGHT * w) / h), canvasHeight: CANVAS_HEIGHT };
};

export const parseTransition = (value: string): Transition | null => {
  const normalized = value.trim().toLowerCase();
  return TRANSITIONS.find((transition) => transition === normalized) ?? null;
};

export const parseStepKey = (value: string): StepKey => {
  if (value === "") return { key: null, valid: true };
  const key = parseBoundedInteger(value);
  return key === null ? { key: null, valid: false } : { key, valid: true };
};

export const normalizeTitle = (value: string): string => value.replace(WHITESPACE_RUN, " ").trim();

const DEFAULT_ASPECT = parseAspect(DEFAULT_ASPECT_VALUE) as Aspect;

const quote = (value: string) => JSON.stringify(value);

const readAspect = (body: Element | null, warnings: DeckWarning[]): Aspect => {
  const value = body?.getAttribute("data-aspect") ?? null;
  if (value === null) return DEFAULT_ASPECT;
  const aspect = parseAspect(value);
  if (aspect) return aspect;
  warnings.push({
    code: "invalid-aspect",
    message: `<body>의 data-aspect 값 ${quote(value)}이(가) 올바르지 않아 ${DEFAULT_ASPECT_VALUE}을(를) 씁니다. 형식은 W:H(정수 1~9999, 비율 1:4~4:1)입니다.`,
  });
  return DEFAULT_ASPECT;
};

const readTransition = (element: Element | null, fallback: Transition, owner: string, warnings: DeckWarning[]): Transition => {
  const value = element?.getAttribute("data-transition") ?? null;
  if (value === null) return fallback;
  const transition = parseTransition(value);
  if (transition) return transition;
  warnings.push({
    code: "invalid-transition",
    message: `${owner}의 data-transition 값 ${quote(value)}을(를) 알 수 없어 ${fallback}을(를) 씁니다. 쓸 수 있는 값은 none, fade, slide입니다.`,
  });
  return fallback;
};

const isNested = (slide: Element) => slide.parentElement?.closest(SLIDE_SELECTOR) != null;

const isSkipped = (slide: Element) => {
  const value = slide.getAttribute("data-skip");
  return value !== null && value.toLowerCase() !== "false";
};

const readTitle = (slide: Element, number: number): string => {
  const authored = normalizeTitle(slide.getAttribute("data-title") ?? "");
  if (authored) return authored;
  for (const heading of slide.querySelectorAll(HEADING_SELECTOR)) {
    const text = normalizeTitle(heading.textContent ?? "");
    if (text) return text;
  }
  return `슬라이드 ${number}`;
};

const readNotes = (slide: Element): string => {
  const asideNotes = Array.from(slide.querySelectorAll(NOTES_SELECTOR), (aside) => aside.textContent ?? "");
  return [slide.getAttribute("data-notes") ?? "", ...asideNotes]
    .map((part) => part.trim())
    .filter((part) => part !== "")
    .join("\n");
};

const readSteps = (slide: Element, number: number, warnings: DeckWarning[]) => {
  const keyed: { element: Element; key: number }[] = [];
  let previousKey = 0;
  for (const element of slide.querySelectorAll(STEP_SELECTOR)) {
    const value = element.getAttribute("data-step") ?? "";
    const parsed = parseStepKey(value);
    if (!parsed.valid) {
      warnings.push({
        code: "invalid-step",
        message: `슬라이드 ${number}의 data-step 값 ${quote(value)}이(가) 1~9999의 정수가 아니어서 값이 없는 것으로 봅니다.`,
      });
    }
    const key = parsed.key ?? previousKey + 1;
    keyed.push({ element, key });
    previousKey = key;
  }
  const distinctKeys = [...new Set(keyed.map(({ key }) => key))].sort((left, right) => left - right);
  const stepByKey = new Map(distinctKeys.map((key, index) => [key, index + 1]));
  const steps = keyed.map(({ element, key }) => ({ element, key, step: stepByKey.get(key) ?? 0 }));
  return { steps, stepCount: distinctKeys.length };
};

const readSlide = (element: Element, number: number, deckTransition: Transition, warnings: DeckWarning[]): Slide => {
  const transition = readTransition(element, deckTransition, `슬라이드 ${number}`, warnings);
  const { steps, stepCount } = readSteps(element, number, warnings);
  return { element, number, title: readTitle(element, number), notes: readNotes(element), transition, steps, stepCount };
};

const documentOf = (root: ParentNode): Document | null =>
  root.nodeType === DOCUMENT_NODE ? (root as Document) : root.ownerDocument;

/**
 * Reads the deck under `root` (a Document, or any ParentNode whose owner document holds the deck attributes on <body>).
 * `slides` holds presentable slides in document order; `skipped` holds data-skip slides so callers can tell
 * "no section.slide at all" (both empty) from "every slide skipped" (only `skipped` non-empty).
 */
export const parseDeck = (root: ParentNode): Deck => {
  const warnings: DeckWarning[] = [];
  const body = documentOf(root)?.body ?? null;
  const aspect = readAspect(body, warnings);
  const transition = readTransition(body, DEFAULT_TRANSITION, "<body>", warnings);
  const slides: Slide[] = [];
  const skipped: Element[] = [];
  root.querySelectorAll(SLIDE_SELECTOR).forEach((element, index) => {
    if (isNested(element)) {
      warnings.push({
        code: "nested-slide",
        message: `문서의 ${index + 1}번째 section.slide는 다른 section.slide 안에 있어 슬라이드로 치지 않고 바깥 슬라이드의 내용으로 둡니다.`,
      });
      return;
    }
    if (isSkipped(element)) {
      skipped.push(element);
      return;
    }
    slides.push(readSlide(element, slides.length + 1, transition, warnings));
  });
  return { aspect, transition, slides, skipped, warnings };
};
