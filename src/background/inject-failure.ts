import type { RunFailure } from "../shared/messages.ts";

export interface InjectionFailure {
  message: string;
  fileAccess: boolean;
}

// Chrome's refusals when activeTab does not cover the tab: the S1 page message, its URL variant, and restricted schemes.
// A file:// tab with the toggle off reads the same as any other refusal, so fileAccess is what tells them apart (design 4.2).
const DENIED_PATTERNS = [
  /^Cannot access contents of (the page|url )/,
  /^Cannot access a [a-z-]+:\/\/ URL/,
  /^The extensions gallery cannot be scripted/,
];

const CONTEXT_INVALIDATED = /context invalidated/i;

export const classifyInjectionFailure = ({ message, fileAccess }: InjectionFailure): RunFailure => {
  if (DENIED_PATTERNS.some((pattern) => pattern.test(message))) return { ok: false, reason: "denied", fileAccess };
  if (CONTEXT_INVALIDATED.test(message)) return { ok: false, reason: "context-invalid", fileAccess };
  return { ok: false, reason: "unknown", fileAccess };
};
