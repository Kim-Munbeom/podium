// Applies and reverts the print layout. Touches the DOM only inside the returned functions, never at import time.
import { parseDeck } from "../../shared/convention.ts";
import type { Deck } from "../../shared/convention.ts";
import { buildPrintCss, CHAIN_ATTRIBUTE, SKIP_ATTRIBUTE, SLIDE_ATTRIBUTE, STYLE_ATTRIBUTE } from "./print-css.ts";
import { STRINGS } from "./strings.ts";
import type { PrintFailureReason, PrintResponse, PrintWarning } from "../../shared/messages.ts";

const PRESENTATION_ATTRIBUTE = "data-podium-active";
const LOADING_ATTRIBUTE = "loading";
const LAZY_IMAGE_SELECTOR = 'img[loading="lazy" i]';
const RESOURCE_WAIT_LIMIT_MS = 5_000;

interface LoadingRecord {
  image: HTMLImageElement;
  original: string | null;
}

interface AppliedPrint {
  pages: number;
  ready: Promise<PrintResponse>;
  restore: () => void;
}

const refuse = (reason: PrintFailureReason, warnings: PrintWarning[] = []): PrintResponse => ({ ok: false, reason, pages: 0, warnings });

const collectChain = (deck: Deck) => {
  const chain = new Set<Element>();
  for (const { element } of deck.slides) {
    for (let ancestor = element.parentElement; ancestor && !chain.has(ancestor); ancestor = ancestor.parentElement) {
      chain.add(ancestor);
    }
  }
  return chain;
};

const markDeck = (deck: Deck) => {
  const marks: [Element, string][] = [];
  const mark = (element: Element, attribute: string, value = "") => {
    element.setAttribute(attribute, value);
    marks.push([element, attribute]);
  };
  for (const { element, number } of deck.slides) mark(element, SLIDE_ATTRIBUTE, String(number));
  for (const element of deck.skipped) mark(element, SKIP_ATTRIBUTE);
  for (const element of collectChain(deck)) mark(element, CHAIN_ATTRIBUTE);
  return () => {
    for (const [element, attribute] of marks) element.removeAttribute(attribute);
  };
};

const makeLazyImagesEager = (deck: Deck): LoadingRecord[] =>
  deck.slides.flatMap(({ element }) =>
    Array.from(element.querySelectorAll<HTMLImageElement>(LAZY_IMAGE_SELECTOR), (image) => {
      const original = image.getAttribute(LOADING_ATTRIBUTE);
      image.setAttribute(LOADING_ATTRIBUTE, "eager");
      return { image, original };
    }),
  );

const restoreLoading = ({ image, original }: LoadingRecord) => {
  if (original === null) image.removeAttribute(LOADING_ATTRIBUTE);
  else image.setAttribute(LOADING_ATTRIBUTE, original);
};

const insertStyle = (css: string) => {
  const style = document.createElement("style");
  style.setAttribute(STYLE_ATTRIBUTE, "");
  style.textContent = css;
  (document.head ?? document.documentElement).append(style);
  return style;
};

// Convention rule 7: a slide the author hid by default is still a page, so force it visible and say so.
const revealHiddenSlides = (deck: Deck, style: HTMLStyleElement): PrintWarning[] => {
  const hidden = deck.slides.filter(({ element }) => getComputedStyle(element).display === "none").map(({ number }) => number);
  if (hidden.length === 0) return [];
  style.textContent = buildPrintCss(deck.aspect, hidden);
  return hidden.map((number) => ({ code: "hidden-slide", message: STRINGS.hiddenSlide(number) }));
};

const waitForResources = async (images: HTMLImageElement[]) => {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const limit = new Promise<void>((resolve) => {
    timer = setTimeout(resolve, RESOURCE_WAIT_LIMIT_MS);
  });
  const loaded = Promise.all([Promise.allSettled(images.map((image) => image.decode())), document.fonts.ready]);
  await Promise.race([loaded, limit]);
  clearTimeout(timer);
};

const applyPrintLayout = (deck: Deck): AppliedPrint => {
  const { scrollX, scrollY } = window;
  const unmark = markDeck(deck);
  const style = insertStyle(buildPrintCss(deck.aspect));
  const warnings = [...deck.warnings, ...revealHiddenSlides(deck, style)];
  const loadingRecords = makeLazyImagesEager(deck);
  const pages = deck.slides.length;
  const ready = waitForResources(loadingRecords.map(({ image }) => image)).then((): PrintResponse => ({ ok: true, pages, warnings }));
  const restore = () => {
    style.remove();
    unmark();
    loadingRecords.forEach(restoreLoading);
    window.scrollTo(scrollX, scrollY);
  };
  return { pages, ready, restore };
};

export const createPrintSession = () => {
  let applied: AppliedPrint | null = null;

  const prepare = (): Promise<PrintResponse> => {
    if (applied) return applied.ready;
    if (document.documentElement.hasAttribute(PRESENTATION_ATTRIBUTE)) return Promise.resolve(refuse("presentation-active"));
    const deck = parseDeck(document);
    if (deck.slides.length === 0) {
      return Promise.resolve(refuse(deck.skipped.length === 0 ? "no-slides" : "all-skipped", deck.warnings));
    }
    applied = applyPrintLayout(deck);
    return applied.ready;
  };

  const cleanup = (): PrintResponse => {
    if (!applied) return { ok: true, pages: 0, warnings: [] };
    const { pages, restore } = applied;
    applied = null;
    restore();
    return { ok: true, pages, warnings: [] };
  };

  return { prepare, cleanup };
};
