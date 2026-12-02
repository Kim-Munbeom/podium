import { normalizeTitle, parseDeck } from "../../shared/convention.ts";
import type { Deck, Slide } from "../../shared/convention.ts";
import { first, goto, last, next, prev } from "../../shared/navigation.ts";
import type { NavigationState, StepCounts } from "../../shared/navigation.ts";
import { MESSAGE_TYPE } from "../../shared/messages.ts";
import type { OpenPresenterResponse, PresentResponse, PresenterContentMessage, PresenterNavMessage } from "../../shared/messages.ts";
import { createHud } from "./hud.ts";
import type { Hud } from "./hud.ts";
import { isEditableTarget, resolvePresentKey } from "./keys.ts";
import type { PresentKeyAction } from "./keys.ts";
import { fitCanvas, isMisplaced, slideIndexFromHash } from "./layout.ts";
import type { Canvas } from "./layout.ts";
import { sessionCss } from "./present-css.ts";
import type { Direction } from "./present-css.ts";
import { createPresenterLink } from "./presenter-link.ts";
import type { PresenterLink } from "./presenter-link.ts";
import { STRINGS } from "./strings.ts";

const ATTRIBUTE = {
  active: "data-podium-active",
  slide: "data-podium-slide",
  skip: "data-podium-skip",
  current: "data-podium-current",
  direction: "data-podium-dir",
  display: "data-podium-display",
  pending: "data-podium-pending",
  chain: "data-podium-chain",
  style: "data-podium-style",
} as const;

const SLIDE_ATTRIBUTES = [ATTRIBUTE.slide, ATTRIBUTE.current, ATTRIBUTE.direction, ATTRIBUTE.display];

// Matches the HUD's idle delay so the reload notice stays readable until the presentation ends.
const RELOAD_NOTICE_MS = 2000;
const CONTEXT_INVALIDATED = /context invalidated/i;

interface Origin {
  href: string;
  scrollX: number;
  scrollY: number;
  fullscreen: Element | null;
}

interface Session {
  deck: Deck;
  canvas: Canvas;
  stepCounts: StepCounts;
  state: NavigationState;
  direction: Direction | undefined;
  chain: Element[];
  style: HTMLStyleElement;
  hud: Hud;
  origin: Origin;
  displayWarned: boolean;
  startedAt: number;
  presenters: PresenterLink;
  reloadTimer: ReturnType<typeof setTimeout> | undefined;
}

let session: Session | undefined;

const hasResidue = () => document.documentElement.hasAttribute(ATTRIBUTE.active);

const currentSlide = (active: Session): Slide => active.deck.slides[active.state.index]!;

const ancestorsOf = (slides: Slide[]) => {
  const chain = new Set<Element>();
  for (const { element } of slides) {
    for (let ancestor = element.parentElement; ancestor && !chain.has(ancestor); ancestor = ancestor.parentElement) chain.add(ancestor);
  }
  return [...chain];
};

const writeStyle = (active: Session) => {
  const fit = fitCanvas(window.innerWidth, window.innerHeight, active.canvas);
  active.style.textContent = sessionCss(active.canvas, fit, currentSlide(active).transition, active.direction);
};

const warnIfMisplaced = (active: Session) => {
  const fit = fitCanvas(window.innerWidth, window.innerHeight, active.canvas);
  if (isMisplaced(currentSlide(active).element.getBoundingClientRect(), fit, active.canvas)) active.hud.showToast(STRINGS.positionWarning);
};

const leaveSlide = (slide: Slide) => {
  for (const name of [ATTRIBUTE.current, ATTRIBUTE.direction, ATTRIBUTE.display]) slide.element.removeAttribute(name);
};

// The author's display value stays unless it computes to none, which would leave a blank screen (convention 4.7).
const enterSlide = (active: Session, slide: Slide) => {
  slide.element.setAttribute(ATTRIBUTE.current, "");
  if (active.direction) slide.element.setAttribute(ATTRIBUTE.direction, active.direction);
  if (getComputedStyle(slide.element).display !== "none") return;
  slide.element.setAttribute(ATTRIBUTE.display, "block");
  if (active.displayWarned) return;
  active.displayWarned = true;
  active.hud.showToast(STRINGS.displayWarning);
};

const revealSteps = (slide: Slide, step: number) => {
  for (const { element, step: stepNumber } of slide.steps) element.toggleAttribute(ATTRIBUTE.pending, stepNumber > step);
};

const render = (active: Session, previousIndex: number | undefined) => {
  const slide = currentSlide(active);
  if (previousIndex !== active.state.index) {
    if (previousIndex !== undefined) leaveSlide(active.deck.slides[previousIndex]!);
    enterSlide(active, slide);
  }
  revealSteps(slide, active.state.step);
  writeStyle(active);
  history.replaceState(history.state, "", `#${slide.number}`);
  active.hud.setCounter(slide.number, active.deck.slides.length);
  active.hud.wake();
  active.presenters.broadcast({ type: "state", state: { ...active.state } });
};

type Move = (state: NavigationState, stepCounts: StepCounts) => NavigationState;

const MOVES: Record<"next" | "prev" | "first" | "last", Move> = {
  next,
  prev,
  first: () => first(),
  last: (_state, stepCounts) => last(stepCounts),
};

const moveTo = (target: NavigationState) => {
  const active = session;
  if (!active) return;
  if (target.index === active.state.index && target.step === active.state.step) {
    active.hud.wake();
    return;
  }
  const previousIndex = active.state.index;
  active.state = target;
  if (target.index !== previousIndex) active.direction = target.index > previousIndex ? "forward" : "backward";
  render(active, previousIndex);
};

const move = (kind: keyof typeof MOVES) => {
  if (session) moveTo(MOVES[kind](session.state, session.stepCounts));
};

// The presenter window only sends commands; this tab stays the single source of truth (design D4).
const onPresenterNav = (message: PresenterNavMessage) => {
  if (!session) return;
  if (message.op === "goto") moveTo(goto(session.state, session.stepCounts, message.index));
  else move(message.op);
};

const initMessage = (active: Session): PresenterContentMessage => ({
  type: "init",
  deck: {
    title: normalizeTitle(document.title),
    total: active.deck.slides.length,
    slides: active.deck.slides.map(({ title, notes, stepCount }) => ({ title, notes, stepCount })),
  },
  state: { ...active.state },
  startedAt: active.startedAt,
});

export const acceptPresenter = (port: chrome.runtime.Port) => {
  if (!session) {
    port.disconnect();
    return;
  }
  session.presenters.accept(port, initMessage(session));
};

// An orphaned script (extension reloaded or removed) can no longer reach the extension, so it tells the user and ends.
const onRuntimeFailure = (active: Session, error: unknown) => {
  if (session !== active) return;
  if (!(error instanceof Error && CONTEXT_INVALIDATED.test(error.message))) {
    active.hud.showToast(STRINGS.presenterOpenFailed);
    return;
  }
  active.hud.showToast(STRINGS.reloadNotice);
  active.reloadTimer ??= setTimeout(() => {
    if (session === active) stop();
  }, RELOAD_NOTICE_MS);
};

const requestPresenterWindow = async (): Promise<OpenPresenterResponse | undefined> =>
  chrome.runtime.sendMessage({ type: MESSAGE_TYPE.openPresenter });

const openPresenter = () => {
  const active = session;
  if (!active) return;
  if (active.presenters.isConnected()) {
    active.presenters.broadcast({ type: "focus" });
    return;
  }
  requestPresenterWindow().then(
    (response) => {
      if (!response?.ok) onRuntimeFailure(active, undefined);
    },
    (error: unknown) => onRuntimeFailure(active, error),
  );
};

// A refused fullscreen request leaves the presentation usable as is; there is nothing to recover.
const toggleFullscreen = () => {
  const request = document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen();
  request.catch(() => undefined);
};

const runKeyAction = (action: PresentKeyAction) => {
  if (action === "fullscreen") toggleFullscreen();
  else if (action === "presenter") openPresenter();
  else if (action === "stop") stop();
  else move(action);
};

const onKeyDown = (event: KeyboardEvent) => {
  if (!session || event.isComposing || isEditableTarget(event.composedPath()[0])) return;
  const action = resolvePresentKey(event);
  if (!action) return;
  event.preventDefault();
  event.stopImmediatePropagation();
  runKeyAction(action);
};

const onResize = () => {
  if (session) writeStyle(session);
};

const onPageHide = () => {
  stop();
};

const restoreScroll = (origin: Origin) => window.scrollTo({ left: origin.scrollX, top: origin.scrollY, behavior: "instant" });

const open = (deck: Deck): Session => {
  const origin: Origin = { href: location.href, scrollX: window.scrollX, scrollY: window.scrollY, fullscreen: document.fullscreenElement };
  const stepCounts = deck.slides.map((slide) => slide.stepCount);
  const chain = ancestorsOf(deck.slides);
  document.documentElement.setAttribute(ATTRIBUTE.active, "");
  for (const slide of deck.slides) slide.element.setAttribute(ATTRIBUTE.slide, String(slide.number));
  for (const element of deck.skipped) element.setAttribute(ATTRIBUTE.skip, "");
  for (const element of chain) element.setAttribute(ATTRIBUTE.chain, "");
  const style = document.createElement("style");
  style.setAttribute(ATTRIBUTE.style, "");
  (document.head ?? document.documentElement).append(style);
  const hud = createHud({ onPrevious: () => move("prev"), onNext: () => move("next"), onPresenter: openPresenter });
  const state = goto(first(), stepCounts, slideIndexFromHash(location.hash, deck.slides.length));
  const canvas = { width: deck.aspect.canvasWidth, height: deck.aspect.canvasHeight };
  const presenters = createPresenterLink(onPresenterNav);
  return {
    deck,
    canvas,
    stepCounts,
    state,
    direction: undefined,
    chain,
    style,
    hud,
    origin,
    displayWarned: false,
    startedAt: Date.now(),
    presenters,
    reloadTimer: undefined,
  };
};

const close = (active: Session) => {
  clearTimeout(active.reloadTimer);
  active.presenters.close();
  window.removeEventListener("keydown", onKeyDown, true);
  window.removeEventListener("resize", onResize);
  window.removeEventListener("pagehide", onPageHide);
  active.hud.remove();
  active.style.remove();
  for (const slide of active.deck.slides) {
    for (const name of SLIDE_ATTRIBUTES) slide.element.removeAttribute(name);
    for (const { element } of slide.steps) element.removeAttribute(ATTRIBUTE.pending);
  }
  for (const element of active.deck.skipped) element.removeAttribute(ATTRIBUTE.skip);
  for (const element of active.chain) element.removeAttribute(ATTRIBUTE.chain);
  document.documentElement.removeAttribute(ATTRIBUTE.active);
  history.replaceState(history.state, "", active.origin.href);
  restoreScroll(active.origin);
  if (!document.fullscreenElement || document.fullscreenElement === active.origin.fullscreen) return;
  // Leaving fullscreen resizes the viewport, which can clamp the scroll position restored above.
  document.exitFullscreen().then(() => restoreScroll(active.origin), () => undefined);
};

const activeResponse = (active: Session): PresentResponse => ({
  ok: true,
  active: true,
  total: active.deck.slides.length,
  warnings: active.deck.warnings,
});

export const start = (): PresentResponse => {
  if (session) return activeResponse(session);
  if (hasResidue()) return { ok: false, reason: "context-invalid" };
  const deck = parseDeck(document);
  if (deck.slides.length === 0) return { ok: false, reason: deck.skipped.length === 0 ? "no-slides" : "all-skipped" };
  const active = open(deck);
  session = active;
  render(active, undefined);
  warnIfMisplaced(active);
  window.addEventListener("keydown", onKeyDown, true);
  window.addEventListener("resize", onResize);
  window.addEventListener("pagehide", onPageHide);
  return activeResponse(active);
};

export const stop = (): PresentResponse => {
  const active = session;
  if (!active) return hasResidue() ? { ok: false, reason: "context-invalid" } : { ok: true, active: false, total: 0, warnings: [] };
  session = undefined;
  close(active);
  return { ok: true, active: false, total: active.deck.slides.length, warnings: [] };
};

export const toggle = (): PresentResponse => (session ? stop() : start());
