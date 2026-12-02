// Pure viewer rules. No DOM or chrome.* access so Node can import this module directly.

export const HEADER_SCAN_BYTES = 1024;
const PDF_SIGNATURE = Array.from("%PDF-", (character) => character.charCodeAt(0));

export type FileProblem = "empty" | "not-pdf";

const containsSignature = (head: Uint8Array) => {
  const lastStart = Math.min(head.length, HEADER_SCAN_BYTES) - PDF_SIGNATURE.length;
  for (let start = 0; start <= lastStart; start += 1) {
    if (PDF_SIGNATURE.every((byte, offset) => head[start + offset] === byte)) return true;
  }
  return false;
};

// PDF readers accept the header anywhere in the first 1024 bytes (ISO 32000 Annex H), so we do too.
export const checkPdfHead = (size: number, head: Uint8Array): FileProblem | undefined => {
  if (size === 0) return "empty";
  if (!containsSignature(head)) return "not-pdf";
  return undefined;
};

export type LoadProblem = "password" | "invalid" | "unknown";

// Worker errors are rebuilt on the main thread, so the name is the reliable signal.
export const classifyLoadError = (error: unknown): LoadProblem => {
  const name = error instanceof Error ? error.name : undefined;
  if (name === "PasswordException") return "password";
  if (name === "InvalidPDFException") return "invalid";
  return "unknown";
};

export const fitScale = (viewWidth: number, viewHeight: number, pageWidth: number, pageHeight: number) =>
  Math.min(viewWidth / pageWidth, viewHeight / pageHeight);

export type KeyAction = "next" | "prev" | "first" | "last" | "toggle-fullscreen" | "exit-fullscreen";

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

export const resolveKey = (input: KeyInput, isFullscreen: boolean): KeyAction | undefined => {
  if (input.ctrlKey || input.metaKey || input.altKey) return undefined;
  if (input.key === " ") return input.shiftKey ? "prev" : "next";
  if (NEXT_KEYS.has(input.key)) return "next";
  if (PREV_KEYS.has(input.key)) return "prev";
  if (input.key === "Home") return "first";
  if (input.key === "End") return "last";
  // code covers a Korean IME, where the F key reports key "ㄹ".
  if (input.code === "KeyF" || input.key === "f" || input.key === "F") return "toggle-fullscreen";
  if (input.key === "Escape" && isFullscreen) return "exit-fullscreen";
  return undefined;
};

export const targetPage = (action: "next" | "prev" | "first" | "last", current: number, total: number) => {
  if (action === "first") return 1;
  if (action === "last") return total;
  const step = action === "next" ? 1 : -1;
  return Math.min(Math.max(current + step, 1), total);
};
