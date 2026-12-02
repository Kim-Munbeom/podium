import { resolvePresentKey } from "../content/present/keys.ts";
import { PRESENTER_PORT_NAME, isPresenterContentMessage } from "../shared/messages.ts";
import type { PresenterContentMessage, PresenterNavOp, PresenterSlide, PresenterState } from "../shared/messages.ts";
import { STRINGS } from "./strings.ts";
import type { StringKey } from "./strings.ts";

type ViewName = "connecting" | "problem" | "console";
type StepOp = Exclude<PresenterNavOp, "goto">;

interface Presentation {
  title: string;
  slides: PresenterSlide[];
  state: PresenterState;
  startedAt: number;
}

const TAB_PARAMETER = /^\d+$/;
const ELAPSED_TICK_MS = 1000;
const SECONDS_PER_MINUTE = 60;
const SECONDS_PER_HOUR = 3600;
const STEP_OPS: readonly string[] = ["next", "prev", "first", "last"] satisfies StepOp[];

const byId = <T extends HTMLElement>(id: string) => {
  const element = document.getElementById(id);
  if (!element) throw new Error(`presenter.html에 #${id}가 없다`);
  return element as T;
};

const views: Record<ViewName, HTMLElement> = {
  connecting: byId("connecting"),
  problem: byId("problem"),
  console: byId("console"),
};
const problemMessage = byId("problem-message");
const position = byId("position");
const currentTitle = byId("current-title");
const stepProgress = byId("step-progress");
const elapsed = byId("elapsed");
const endedNotice = byId("ended");
const notes = byId("notes");
const notesEmpty = byId("notes-empty");
const nextTitle = byId("next-title");
const previousButton = byId<HTMLButtonElement>("previous");
const nextButton = byId<HTMLButtonElement>("next");

let presentation: Presentation | undefined;
let port: chrome.runtime.Port | undefined;
let elapsedTimer: ReturnType<typeof setInterval> | undefined;
let shownIndex: number | undefined;

const showView = (name: ViewName) => {
  for (const [viewName, element] of Object.entries(views)) element.hidden = viewName !== name;
};

const showProblem = (message: string) => {
  problemMessage.textContent = message;
  showView("problem");
};

const readTabId = (): number | undefined => {
  const value = new URLSearchParams(location.search).get("tab") ?? "";
  if (!TAB_PARAMETER.test(value)) return undefined;
  const tabId = Number(value);
  return Number.isSafeInteger(tabId) ? tabId : undefined;
};

const twoDigits = (value: number) => String(value).padStart(2, "0");

const formatElapsed = (milliseconds: number) => {
  const totalSeconds = Math.max(0, Math.floor(milliseconds / 1000));
  const hours = Math.floor(totalSeconds / SECONDS_PER_HOUR);
  const minutes = Math.floor((totalSeconds % SECONDS_PER_HOUR) / SECONDS_PER_MINUTE);
  const seconds = totalSeconds % SECONDS_PER_MINUTE;
  const clock = `${twoDigits(minutes)}:${twoDigits(seconds)}`;
  return hours > 0 ? `${hours}:${clock}` : clock;
};

const updateElapsed = () => {
  if (presentation) elapsed.textContent = formatElapsed(Date.now() - presentation.startedAt);
};

// Notes are the parser's plain text and must never become markup (convention 6.2), hence textContent only.
const render = (current: Presentation) => {
  const { index, step } = current.state;
  const slide = current.slides[index];
  if (!slide) return;
  position.textContent = STRINGS.position(index + 1, current.slides.length);
  currentTitle.textContent = slide.title;
  stepProgress.textContent = slide.stepCount === 0 ? STRINGS.noSteps : STRINGS.steps(step, slide.stepCount);
  notes.textContent = slide.notes;
  notes.hidden = slide.notes === "";
  notesEmpty.hidden = slide.notes !== "";
  if (shownIndex !== index) notes.scrollTop = 0;
  shownIndex = index;
  nextTitle.textContent = current.slides[index + 1]?.title ?? STRINGS.lastSlide;
};

const markEnded = () => {
  clearInterval(elapsedTimer);
  endedNotice.hidden = false;
  previousButton.disabled = true;
  nextButton.disabled = true;
  port?.disconnect();
  port = undefined;
};

// A refused focus request leaves the window usable where it is; there is nothing to recover.
const focusWindow = () => {
  chrome.windows
    .getCurrent()
    .then((current) => (current.id === undefined ? undefined : chrome.windows.update(current.id, { focused: true })))
    .catch(() => undefined);
};

const onPortMessage = (message: PresenterContentMessage) => {
  if (message.type === "init") {
    presentation = { title: message.deck.title, slides: message.deck.slides, state: message.state, startedAt: message.startedAt };
    document.title = STRINGS.documentTitle(message.deck.title);
    render(presentation);
    updateElapsed();
    elapsedTimer = setInterval(updateElapsed, ELAPSED_TICK_MS);
    showView("console");
    return;
  }
  if (message.type === "state") {
    if (!presentation) return;
    presentation.state = message.state;
    render(presentation);
    return;
  }
  if (message.type === "ended") {
    markEnded();
    return;
  }
  focusWindow();
};

// A tab without a listening presentation drops the port at once, before any init arrives.
const onPortDisconnect = () => {
  void chrome.runtime.lastError;
  port = undefined;
  if (presentation) markEnded();
  else showProblem(STRINGS.problemNotPresenting);
};

const sendNav = (op: StepOp) => {
  port?.postMessage({ type: "nav", op });
};

const isStepOp = (value: string): value is StepOp => STEP_OPS.includes(value);

const onKeyDown = (event: KeyboardEvent) => {
  if (!port || event.isComposing) return;
  const action = resolvePresentKey(event);
  if (!action || !isStepOp(action)) return;
  event.preventDefault();
  sendNav(action);
};

const applyStrings = () => {
  document.title = STRINGS.documentTitle("");
  for (const element of document.querySelectorAll<HTMLElement>("[data-string]")) {
    element.textContent = STRINGS[element.dataset.string as StringKey];
  }
  position.setAttribute("aria-label", STRINGS.positionLabel);
  elapsed.setAttribute("aria-label", STRINGS.elapsedLabel);
  previousButton.setAttribute("aria-label", STRINGS.previous);
  nextButton.setAttribute("aria-label", STRINGS.next);
};

// Buttons never take focus, so Space keeps meaning "next" instead of re-clicking the last button.
const bindButton = (button: HTMLButtonElement, op: StepOp) => {
  button.addEventListener("pointerdown", (event) => event.preventDefault());
  button.addEventListener("click", () => sendNav(op));
};

const connect = (tabId: number) => {
  port = chrome.tabs.connect(tabId, { name: PRESENTER_PORT_NAME });
  port.onMessage.addListener((message: unknown) => {
    if (isPresenterContentMessage(message)) onPortMessage(message);
  });
  port.onDisconnect.addListener(onPortDisconnect);
};

applyStrings();
bindButton(previousButton, "prev");
bindButton(nextButton, "next");
window.addEventListener("keydown", onKeyDown);
const tabId = readTabId();
if (tabId === undefined) showProblem(STRINGS.problemNoTab);
else connect(tabId);
