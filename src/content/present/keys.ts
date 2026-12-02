export type PresentKeyAction = "next" | "prev" | "first" | "last" | "fullscreen" | "presenter" | "stop";

export interface KeyInput {
  key: string;
  code: string;
  shiftKey: boolean;
  ctrlKey: boolean;
  metaKey: boolean;
  altKey: boolean;
}

const NEXT_KEYS = new Set(["ArrowRight", "ArrowDown", "PageDown"]);
const PREV_KEYS = new Set(["ArrowLeft", "ArrowUp", "PageUp"]);
const EDITABLE_SELECTOR = "input, textarea, select";

export const resolvePresentKey = (input: KeyInput): PresentKeyAction | undefined => {
  if (input.ctrlKey || input.metaKey || input.altKey) return undefined;
  if (input.key === " ") return input.shiftKey ? "prev" : "next";
  if (NEXT_KEYS.has(input.key)) return "next";
  if (PREV_KEYS.has(input.key)) return "prev";
  if (input.key === "Home") return "first";
  if (input.key === "End") return "last";
  // code covers a Korean IME, where the F key reports key "ㄹ".
  if (input.code === "KeyF" || input.key === "f" || input.key === "F") return "fullscreen";
  if (input.code === "KeyP" || input.key === "p" || input.key === "P") return "presenter";
  if (input.key === "Escape") return "stop";
  return undefined;
};

export const isEditableTarget = (target: EventTarget | undefined) =>
  target instanceof HTMLElement && (target.isContentEditable || target.matches(EDITABLE_SELECTOR));
