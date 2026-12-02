// Each feature adds its own type and guard here; receivers ignore types outside their own prefix.
import type { DeckWarning } from "./convention.ts";

export const MESSAGE_TYPE = {
  present: "podium/present",
  openPresenter: "podium/open-presenter",
  print: "podium/print",
  run: "podium/run",
} as const;

export const PRESENT_ACTIONS = ["start", "stop", "toggle"] as const;

export type PresentAction = (typeof PRESENT_ACTIONS)[number];

export interface PresentMessage {
  type: typeof MESSAGE_TYPE.present;
  action: PresentAction;
}

export type PresentFailureReason = "no-slides" | "all-skipped" | "context-invalid";

export type PresentResponse =
  | { ok: true; active: boolean; total: number; warnings: DeckWarning[] }
  | { ok: false; reason: PresentFailureReason };

const isRecord = (value: unknown): value is Record<string, unknown> => typeof value === "object" && value !== null;

export const isPresentMessage = (value: unknown): value is PresentMessage =>
  isRecord(value) &&
  value.type === MESSAGE_TYPE.present &&
  PRESENT_ACTIONS.some((action) => action === value.action);

// Print keeps "hidden-slide" in its warnings where the presentation shows a HUD toast instead; both mean the same to the user.
export interface RuntimeWarning {
  code: DeckWarning["code"] | "hidden-slide";
  message: string;
}

export const PRINT_ACTIONS = ["start", "prepare", "cleanup"] as const;

export type PrintAction = (typeof PRINT_ACTIONS)[number];

export interface PrintMessage {
  type: typeof MESSAGE_TYPE.print;
  action: PrintAction;
}

export type PrintFailureReason = "no-slides" | "all-skipped" | "presentation-active";

export type PrintWarning = RuntimeWarning;

export type PrintResponse =
  | { ok: true; pages: number; warnings: PrintWarning[] }
  | { ok: false; reason: PrintFailureReason; pages: 0; warnings: PrintWarning[] };

export const isPrintMessage = (value: unknown): value is PrintMessage =>
  isRecord(value) && value.type === MESSAGE_TYPE.print && PRINT_ACTIONS.some((action) => action === value.action);

export const RUN_MODES = ["present", "print", "viewer"] as const;

export type RunMode = (typeof RUN_MODES)[number];

export interface RunMessage {
  type: typeof MESSAGE_TYPE.run;
  mode: RunMode;
  tabId: number;
}

export const RUN_FAILURE_REASONS = ["denied", "no-slides", "all-skipped", "context-invalid", "unknown"] as const;

export type RunFailureReason = (typeof RUN_FAILURE_REASONS)[number];

export interface RunFailure {
  ok: false;
  reason: RunFailureReason;
  /** chrome.extension.isAllowedFileSchemeAccess() at the time of failure; the popup words "denied" by it. */
  fileAccess: boolean;
}

export type RunResponse = { ok: true; warnings: RuntimeWarning[] } | RunFailure;

export const isRunMessage = (value: unknown): value is RunMessage =>
  isRecord(value) &&
  value.type === MESSAGE_TYPE.run &&
  RUN_MODES.some((mode) => mode === value.mode) &&
  Number.isInteger(value.tabId) &&
  (value.tabId as number) >= 0;

export const isRunResponse = (value: unknown): value is RunResponse => {
  if (!isRecord(value)) return false;
  if (value.ok === true) return Array.isArray(value.warnings);
  return value.ok === false && RUN_FAILURE_REASONS.some((reason) => reason === value.reason) && typeof value.fileAccess === "boolean";
};

export interface OpenPresenterMessage {
  type: typeof MESSAGE_TYPE.openPresenter;
}

export type OpenPresenterResponse = { ok: true } | { ok: false; reason: "no-tab" | "create-failed" };

export const isOpenPresenterMessage = (value: unknown): value is OpenPresenterMessage =>
  isRecord(value) && value.type === MESSAGE_TYPE.openPresenter;

// Presenter window <-> content script port (design D4, 4.2). The service worker never sees these messages.
export const PRESENTER_PORT_NAME = "podium-presenter";

export interface PresenterSlide {
  title: string;
  /** Plain text from the parser; the presenter renders it with textContent only. */
  notes: string;
  stepCount: number;
}

export interface PresenterState {
  index: number;
  step: number;
}

export type PresenterContentMessage =
  | { type: "init"; deck: { title: string; total: number; slides: PresenterSlide[] }; state: PresenterState; startedAt: number }
  | { type: "state"; state: PresenterState }
  | { type: "ended" }
  | { type: "focus" };

export const PRESENTER_NAV_OPS = ["next", "prev", "first", "last", "goto"] as const;

export type PresenterNavOp = (typeof PRESENTER_NAV_OPS)[number];

export type PresenterNavMessage = { type: "nav"; op: Exclude<PresenterNavOp, "goto"> } | { type: "nav"; op: "goto"; index: number };

const PRESENTER_CONTENT_TYPES: readonly PresenterContentMessage["type"][] = ["init", "state", "ended", "focus"];

export const isPresenterContentMessage = (value: unknown): value is PresenterContentMessage =>
  isRecord(value) && PRESENTER_CONTENT_TYPES.some((type) => type === value.type);

export const isPresenterNavMessage = (value: unknown): value is PresenterNavMessage => {
  if (!isRecord(value) || value.type !== "nav") return false;
  if (value.op === "goto") return Number.isInteger(value.index);
  return PRESENTER_NAV_OPS.some((op) => op === value.op);
};
